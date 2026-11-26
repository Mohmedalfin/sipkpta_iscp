import {
  FinalisasiKpError, requireSupervisorCandidate, resolveFinalisasiKpProdi, supervisorCandidateWhere,
} from './finalisasi-kp.service.js';

export const KUOTA_SCOPES = Object.freeze(['GABUNGAN', 'KP', 'ISCP', 'TA']);
export const QUOTA_PAGE_SIZE = 15;
const quotaSelect = { batas_kuota: true, updated_at: true };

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
        kuota_bimbingan: { where: scopeFilter, select: quotaSelect, take: 1 },
      } }),
    db.dosen.count({ where }),
  ]);
  return {
    items: rows.map(({ kuota_bimbingan, ...lecturer }) => ({ ...lecturer, kuota: kuota_bimbingan[0] ?? null })),
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

async function lockQuota(db, lecturerId) {
  await db.$queryRaw`SELECT pg_advisory_xact_lock(20261126, ${lecturerId}::int) IS NULL AS locked`;
}

export function saveSupervisorQuota(db, actorId, { periodId, lecturerId, scope, limit }) {
  return db.$transaction(async (tx) => {
    const prodiId = await resolveFinalisasiKpProdi(tx, actorId);
    await lockQuota(tx, lecturerId);
    await requireSupervisorCandidate(tx, lecturerId, prodiId);
    const fields = await quotaScope(tx, periodId, scope);
    const where = { ...fields, dosen_id: lecturerId };
    const sibling = await tx.kuotaBimbingan.findFirst({
      where: { periode_akademik_id: periodId, dosen_id: lecturerId,
        tahap_akademik_id: fields.tahap_akademik_id === null ? { not: null } : null },
      select: { id: true },
    });
    if (sibling) throw new FinalisasiKpError(409, 'QUOTA_SCOPE_CONFLICT',
      'Dosen sudah memiliki kuota pada cakupan lain di periode ini.');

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
      data_sebelum: current ? { batas_kuota: current.batas_kuota } : undefined,
      data_sesudah: { ...where, batas_kuota: saved.batas_kuota },
    } });
    return { batas_kuota: saved.batas_kuota, updated_at: saved.updated_at };
  }, { isolationLevel: 'ReadCommitted' });
}
