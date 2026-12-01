import { semesterUsage, lockSemesterQuota } from './semester-quota.service.js';
import { authorizedProdiId } from './mahasiswa.service.js';
import { QUOTA_PAGE_SIZE } from './kuota-bimbingan.service.js';
import { transactionWithRetry } from './pengajuan-kp.service.js';
import { REVIEW_STAGES, reviewerApplicationScope, reviewerCandidateWhere } from './reviewer-stage.service.js';

export const REVIEWER_QUOTA_SCOPES = Object.freeze([...REVIEW_STAGES, 'GABUNGAN']);
const quotaSelect = { batas_kuota: true, updated_at: true };
const error = (status, code, message, details) => Object.assign(new Error(message), { status, code, details });

async function requirePeriod(db, id) {
  if (!await db.periodeAkademik.findUnique({ where: { id }, select: { id: true } })) {
    throw error(404, 'PERIOD_NOT_FOUND', 'Periode akademik tidak ditemukan.');
  }
}

async function reviewerUsage(db, periodId, lecturerIds, scope) {
  if (!lecturerIds.length) return new Map();
  const usage = await semesterUsage(db, 'REVIEWER', periodId, lecturerIds, scope === 'GABUNGAN' ? null : scope);
  return new Map([...usage].map(([id, applications]) => [id, applications.size]));
}

export async function listReviewerQuotas(db, _actorId, { periodId, page, q, scope }) {
  const prodiId = await authorizedProdiId(db);
  await requirePeriod(db, periodId);
  const limit = QUOTA_PAGE_SIZE;
  const where = { ...reviewerCandidateWhere(prodiId), ...(q ? { OR: [
    { nama_lengkap: { contains: q, mode: 'insensitive' } },
    { kode_dosen: { contains: q, mode: 'insensitive' } },
  ] } : {}) };
  const [rows, total] = await db.$transaction([
    db.dosen.findMany({ where, orderBy: [{ nama_lengkap: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit, take: limit, select: {
        id: true, nama_lengkap: true, kode_dosen: true,
        kuota_reviewer: { where: { periode_akademik_id: periodId }, select: { cakupan: true, ...quotaSelect } },
      } }),
    db.dosen.count({ where }),
  ]);
  const usage = await reviewerUsage(db, periodId, rows.map(({ id }) => id), scope);
  return {
    items: rows.map(({ kuota_reviewer, ...lecturer }) => {
      const kuota = kuota_reviewer.find(({ cakupan }) => scope === cakupan) ?? null;
      const konflik_cakupan = kuota_reviewer.find(({ cakupan }) =>
        scope === 'GABUNGAN' ? cakupan !== 'GABUNGAN' : cakupan === 'GABUNGAN')?.cakupan ?? null;
      const terpakai = usage.get(lecturer.id) ?? 0;
      return { ...lecturer, kuota, terpakai, konflik_cakupan, sisa: Math.max(0, (kuota?.batas_kuota ?? 0) - terpakai) };
    }),
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

export async function getReviewerQuotaAssignments(db, _actorId, { periodId, lecturerId, scope, page, q }) {
  const prodiId = await authorizedProdiId(db);
  const [dosen, periode] = await Promise.all([
    db.dosen.findFirst({
      where: { id: lecturerId, ...reviewerCandidateWhere(prodiId) },
      select: { id: true, kode_dosen: true, nama_lengkap: true },
    }),
    db.periodeAkademik.findUnique({ where: { id: periodId },
      select: { id: true, tahun_ajaran: true, semester: true } }),
  ]);
  if (!periode) throw error(404, 'PERIOD_NOT_FOUND', 'Periode akademik tidak ditemukan.');
  if (!dosen) throw error(404, 'REVIEWER_NOT_FOUND', 'Dosen Reviewer tidak ditemukan.');

  const search = { contains: q, mode: 'insensitive' };
  const where = {
    dosen_id: lecturerId, jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF',
    pengajuan: {
      periode_akademik_id: periodId,
      OR: (scope === 'GABUNGAN' ? REVIEW_STAGES : [scope]).map(reviewerApplicationScope),
      mahasiswa: { program_studi_id: prodiId, ...(q && {
        OR: [{ nama_lengkap: search }, { nim: search }],
      }) },
    },
  };
  const limit = QUOTA_PAGE_SIZE;
  const [items, total] = await db.$transaction([
    db.penugasanDosen.findMany({
      where, skip: (page - 1) * limit, take: limit,
      orderBy: [{ pengajuan: { mahasiswa: { nama_lengkap: 'asc' } } }, { id: 'asc' }],
      select: { id: true, status_penugasan: true, pengajuan: { select: {
        mahasiswa: { select: { nama_lengkap: true, nim: true } },
        tahap_akademik: { select: { kode_tahap: true } },
        versi_topik: { select: { judul_penelitian: true } },
      } } },
    }),
    db.penugasanDosen.count({ where }),
  ]);
  return { dosen, periode, cakupan: scope, items,
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

export function saveReviewerQuota(db, actorId, { periodId, lecturerId, limit, scope }) {
  return transactionWithRetry(db, async (tx) => {
    const prodiId = await authorizedProdiId(tx);
    if (!await tx.dosen.findFirst({ where: { ...reviewerCandidateWhere(prodiId), id: lecturerId }, select: { id: true } })) {
      throw error(422, 'INVALID_REVIEWER', 'Dosen bukan kandidat Reviewer aktif pada Prodi ini.');
    }
    await requirePeriod(tx, periodId);
    await lockSemesterQuota(tx, 'REVIEWER', lecturerId);
    const key = { periode_akademik_id: periodId, dosen_id: lecturerId, cakupan: scope };
    const conflict = await tx.kuotaReviewer.findFirst({ where: { ...key,
      cakupan: scope === 'GABUNGAN' ? { not: 'GABUNGAN' } : 'GABUNGAN' }, select: { id: true, cakupan: true, batas_kuota: true } });
    if (conflict) await tx.kuotaReviewer.deleteMany({ where: { ...key,
      cakupan: scope === 'GABUNGAN' ? { not: 'GABUNGAN' } : 'GABUNGAN' } });
    const where = { periode_akademik_id_dosen_id_cakupan: key };
    const before = await tx.kuotaReviewer.findUnique({ where, select: quotaSelect });
    if (before?.batas_kuota === limit) return before;
    const change = { batas_kuota: limit, diubah_oleh_user_id: actorId };
    const saved = await tx.kuotaReviewer.upsert({ where, create: { ...key, ...change },
      update: change, select: { id: true, ...quotaSelect } });
    await tx.auditLog.create({ data: {
      aktor_user_id: actorId, aksi: 'KUOTA_REVIEWER_SIMPAN', entitas: 'KuotaReviewer', entitas_id: BigInt(saved.id),
      data_sebelum: { kuota: before, cakupan_diganti: conflict },
      data_sesudah: { ...key, batas_kuota: limit },
    } });
    return { batas_kuota: saved.batas_kuota, updated_at: saved.updated_at };
  }, { isolationLevel: 'ReadCommitted' });
}
