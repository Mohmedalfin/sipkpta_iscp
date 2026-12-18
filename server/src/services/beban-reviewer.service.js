import { authorizedProdiId } from './mahasiswa.service.js';
import { REVIEW_STAGES, reviewerCandidateWhere, reviewerTaskScope } from './reviewer-stage.service.js';

export const REVIEWER_WORKLOAD_SCOPES = Object.freeze([...REVIEW_STAGES, 'GABUNGAN']);
const PAGE_SIZE = 15;
const lecturerSelect = { id: true, kode_dosen: true, nama_lengkap: true };
const error = (status, code, message) => Object.assign(new Error(message), { status, code });

async function requirePeriod(db, id) {
  if (!await db.periodeAkademik.findUnique({ where: { id }, select: { id: true } })) {
    throw error(404, 'PERIOD_NOT_FOUND', 'Periode akademik tidak ditemukan.');
  }
}

function activeAssignments(prodiId, periodId, scope, studentSearch = '') {
  const stages = scope === 'GABUNGAN' ? REVIEW_STAGES : [scope];
  const search = { contains: studentSearch, mode: 'insensitive' };
  return { jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF', pengajuan: {
    periode_akademik_id: periodId,
    OR: stages.flatMap((stage) => reviewerTaskScope(stage).OR),
    mahasiswa: { program_studi_id: prodiId, ...(studentSearch && {
      OR: [{ nama_lengkap: search }, { nim: search }],
    }) },
  } };
}

export async function listReviewerWorkload(db, _actorId, { periodId, page, q, scope }) {
  const prodiId = await authorizedProdiId(db);
  await requirePeriod(db, periodId);
  const limit = PAGE_SIZE;
  const where = { ...reviewerCandidateWhere(prodiId), ...(q ? { OR: [
    { nama_lengkap: { contains: q, mode: 'insensitive' } },
    { kode_dosen: { contains: q, mode: 'insensitive' } },
  ] } : {}) };
  const [rows, total] = await db.$transaction([
    db.dosen.findMany({ where, orderBy: [{ nama_lengkap: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit, take: limit, select: {
        ...lecturerSelect,
        _count: { select: { penugasan_dosen: { where: activeAssignments(prodiId, periodId, scope) } } },
      } }),
    db.dosen.count({ where }),
  ]);
  return {
    items: rows.map(({ _count, ...lecturer }) => ({ ...lecturer, jumlah_penugasan_aktif: _count.penugasan_dosen })),
    pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

export async function getReviewerWorkloadAssignments(db, _actorId, { periodId, lecturerId, scope, page, q }) {
  const prodiId = await authorizedProdiId(db);
  const [dosen, periode] = await Promise.all([
    db.dosen.findFirst({
      where: { id: lecturerId, ...reviewerCandidateWhere(prodiId) },
      select: lecturerSelect,
    }),
    db.periodeAkademik.findUnique({ where: { id: periodId },
      select: { id: true, tahun_ajaran: true, semester: true } }),
  ]);
  if (!periode) throw error(404, 'PERIOD_NOT_FOUND', 'Periode akademik tidak ditemukan.');
  if (!dosen) throw error(404, 'REVIEWER_NOT_FOUND', 'Dosen Reviewer tidak ditemukan.');

  const where = { dosen_id: lecturerId, ...activeAssignments(prodiId, periodId, scope, q) };
  const limit = PAGE_SIZE;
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

