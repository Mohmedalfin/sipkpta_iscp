import { supervisorSemesterLoad, lockLecturerAssignment } from './semester-quota.service.js';
import {
  FinalisasiKpError, requireSupervisorCandidate, resolveFinalisasiKpProdi, supervisorCandidateWhere,
} from './finalisasi-kp.service.js';

export const KUOTA_SCOPES = Object.freeze(['GABUNGAN', 'KP', 'ISCP', 'TA']);
export const QUOTA_PAGE_SIZE = 15;
const quotaSelect = { batas_kuota: true, updated_at: true };
const emptyLoad = () => ({ warisan: 0, manual: 0, reservasi: 0, total: 0 });

function summarizeLoad(entries) {
  const total = emptyLoad();
  const per_tahap = Object.fromEntries(KUOTA_SCOPES.slice(1).map((stage) => [stage, emptyLoad()]));
  for (const { stage, kind } of entries.values()) {
    const breakdown = per_tahap[stage] ??= emptyLoad();
    total[kind] += 1;
    total.total += 1;
    breakdown[kind] += 1;
    breakdown.total += 1;
  }
  return { ...total, per_tahap };
}

export async function listQuotaPeriods(db, actorId) {
  await resolveFinalisasiKpProdi(db, actorId);
  return db.periodeAkademik.findMany({
    orderBy: [{ tanggal_mulai: 'desc' }, { id: 'desc' }],
    select: { id: true, tahun_ajaran: true, semester: true, status_periode: true },
  });
}

async function quotaScope(db, periodId, scope) {
  const [period, stage] = await Promise.all([
    db.periodeAkademik.findUnique({ where: { id: periodId }, select: { id: true } }),
    scope === 'GABUNGAN' ? null : db.tahapAkademik.findUnique({
      where: { kode_tahap: scope }, select: { id: true, is_aktif: true },
    }),
  ]);
  if (!period) throw new FinalisasiKpError(404, 'PERIOD_NOT_FOUND', 'Periode akademik tidak ditemukan.');
  if (scope !== 'GABUNGAN' && !stage?.is_aktif) {
    throw new FinalisasiKpError(409, 'STAGE_UNAVAILABLE', 'Tahap akademik belum aktif.');
  }
  return { periode_akademik_id: period.id, tahap_akademik_id: stage?.id ?? null };
}

export async function getSupervisorGuidance(db, actorId, { periodId, lecturerId, scope, page, q }) {
  const prodiId = await resolveFinalisasiKpProdi(db, actorId);
  const [filters, lecturer, period] = await Promise.all([
    quotaScope(db, periodId, scope),
    db.dosen.findFirst({
      where: { id: lecturerId, ...supervisorCandidateWhere(prodiId) },
      select: { id: true, kode_dosen: true, nama_lengkap: true },
    }),
    db.periodeAkademik.findUnique({ where: { id: periodId },
      select: { id: true, tahun_ajaran: true, semester: true } }),
  ]);
  if (!lecturer) throw new FinalisasiKpError(404, 'SUPERVISOR_NOT_FOUND', 'Dosen pembimbing tidak ditemukan.');

  const matchesSearch = { contains: q, mode: 'insensitive' };
  const where = {
    dosen_id: lecturerId, jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF',
    pengajuan: {
      periode_akademik_id: filters.periode_akademik_id,
      ...(filters.tahap_akademik_id !== null && { tahap_akademik_id: filters.tahap_akademik_id }),
      mahasiswa: { program_studi_id: prodiId, ...(q && {
        OR: [{ nama_lengkap: matchesSearch }, { nim: matchesSearch }],
      }) },
    },
  };
  const limit = QUOTA_PAGE_SIZE;
  const [items, total] = await db.$transaction([
    db.penugasanDosen.findMany({
      where, skip: (page - 1) * limit, take: limit,
      orderBy: [{ pengajuan: { mahasiswa: { nama_lengkap: 'asc' } } }, { id: 'asc' }],
      select: { id: true, status_penugasan: true, sumber_penugasan: true,
        pengajuan: { select: {
          mahasiswa: { select: { nama_lengkap: true, nim: true } },
          tahap_akademik: { select: { kode_tahap: true } },
          versi_topik: { select: { judul_penelitian: true } },
        } },
      },
    }),
    db.penugasanDosen.count({ where }),
  ]);
  return { dosen: lecturer, periode: period, cakupan: scope, items,
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

export async function listSupervisorQuotas(db, actorId, { periodId, scope, page, q }) {
  const prodiId = await resolveFinalisasiKpProdi(db, actorId);
  const scopeFilter = await quotaScope(db, periodId, scope);
  const limit = QUOTA_PAGE_SIZE;
  const where = { ...supervisorCandidateWhere(prodiId), ...(q ? { OR: [
    { nama_lengkap: { contains: q, mode: 'insensitive' } },
    { kode_dosen: { contains: q, mode: 'insensitive' } },
  ] } : {}) };
  const [rows, total] = await db.$transaction([
    db.dosen.findMany({ where, orderBy: [{ nama_lengkap: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit, take: limit, select: {
        id: true, nama_lengkap: true, kode_dosen: true,
        kuota_bimbingan: { where: { periode_akademik_id: periodId }, select: { ...quotaSelect, tahap_akademik_id: true } },
      } }),
    db.dosen.count({ where }),
  ]);
  const usage = await supervisorSemesterLoad(db, periodId, rows.map((row) => row.id), scope === 'GABUNGAN' ? null : scope);
  return {
    items: rows.map(({ kuota_bimbingan, ...lecturer }) => {
      const kuota = kuota_bimbingan.find((row) => row.tahap_akademik_id === scopeFilter.tahap_akademik_id) ?? null;
      const conflict = kuota_bimbingan.find((row) => scope === 'GABUNGAN' ? row.tahap_akademik_id !== null : row.tahap_akademik_id === null);
      const beban = summarizeLoad(usage.get(lecturer.id));
      const batas_manual = kuota?.batas_kuota ?? null;
      return { ...lecturer, kuota, beban, batas_manual, terpakai: beban.total,
        sisa: Math.max(0, (batas_manual ?? 0) - beban.total),
        konflik_cakupan: conflict ? (conflict.tahap_akademik_id === null ? 'GABUNGAN' : 'KHUSUS') : null };
    }),
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

export function saveSupervisorQuota(db, actorId, { periodId, lecturerId, scope, limit }) {
  return db.$transaction(async (tx) => {
    const prodiId = await resolveFinalisasiKpProdi(tx, actorId);
    await lockLecturerAssignment(tx, 'PEMBIMBING', lecturerId);
    await requireSupervisorCandidate(tx, lecturerId, prodiId);
    const fields = await quotaScope(tx, periodId, scope);
    const where = { ...fields, dosen_id: lecturerId };
    const sibling = await tx.kuotaBimbingan.findFirst({
      where: { periode_akademik_id: periodId, dosen_id: lecturerId,
        tahap_akademik_id: fields.tahap_akademik_id === null ? { not: null } : null },
      select: { id: true },
    });
    if (sibling) await tx.kuotaBimbingan.deleteMany({ where: { periode_akademik_id: periodId, dosen_id: lecturerId,
      tahap_akademik_id: fields.tahap_akademik_id === null ? { not: null } : null } });

    const current = await tx.kuotaBimbingan.findFirst({ where, select: { id: true, ...quotaSelect } });
    const data = { batas_kuota: limit, diubah_oleh_user_id: actorId };
    if (current?.batas_kuota === limit) {
      return { batas_kuota: current.batas_kuota, updated_at: current.updated_at };
    }
    const saved = current
      ? await tx.kuotaBimbingan.update({ where: { id: current.id }, data })
      : await tx.kuotaBimbingan.create({ data: { ...where, ...data } });
    await tx.auditLog.create({ data: {
      aktor_user_id: actorId, aksi: 'KUOTA_BIMBINGAN_SIMPAN', entitas: 'KuotaBimbingan', entitas_id: BigInt(saved.id),
      data_sebelum: { kuota: current ?? null, cakupan_diganti: sibling },
      data_sesudah: { ...where, batas_kuota: saved.batas_kuota },
    } });
    return { batas_kuota: saved.batas_kuota, updated_at: saved.updated_at };
  }, { isolationLevel: 'ReadCommitted' });
}
