import { resolveFinalisasiKpProdi } from './finalisasi-kp.service.js';
import { activeReviewerResults, HASIL_REVIEW } from './review-proposal.service.js';
import { reviewProposalIds } from './reviewer-stage.service.js';
import { EXTENSION_APPLICATION } from './shared/perpanjangan-rules.service.js';
import {
  decisionBlocker, fullSelect, kaprodiScope, present, summarySelect,
} from './perpanjangan-kaprodi.service.js';

// Antrean yang masih menunggu keputusan dinilai kesiapannya satu per satu; batas ini menjaga biaya per permintaan.
const MAX_EVALUATED = 300;
const EVALUATION_BATCH = 10;
const REVIEW_BLOCKERS = new Set(['REVIEW_NOT_COMPLETE', 'PROPOSAL_UNAVAILABLE']);

async function reviewRecap(db, row) {
  if (row.pilihan_topik !== 'BARU') return null;
  const [proposalId] = await reviewProposalIds(db, [row.id], row.tahap_akademik.kode_tahap);
  const results = proposalId && row.versi_topik_id
    ? await activeReviewerResults(db, row.id, proposalId, row.versi_topik_id) : [];
  return { total: results.length, layak: results.filter((result) => result === HASIL_REVIEW.LAYAK).length };
}

async function evaluate(db, row, now) {
  const [blocker, review] = await Promise.all([decisionBlocker(db, row, now), reviewRecap(db, row)]);
  return [row.id, { blocker, review }];
}

async function evaluateAll(db, rows) {
  const now = new Date();
  const entries = [];
  for (let index = 0; index < rows.length; index += EVALUATION_BATCH) {
    entries.push(...await Promise.all(rows.slice(index, index + EVALUATION_BATCH).map((row) => evaluate(db, row, now))));
  }
  return new Map(entries);
}

function readinessOf(row, evaluations) {
  const { blocker } = evaluations.get(row.id) ?? {};
  if (!blocker) return 'SIAP_ACC';
  return REVIEW_BLOCKERS.has(blocker.code) && row.status_pemeriksaan_berkas === 'OK_LENGKAP' ? 'MENUNGGU_REVIEWER' : 'PERLU_DIPERIKSA';
}

function groupByReadiness(pending, evaluations) {
  const groups = { PERLU_DIPERIKSA: [], MENUNGGU_REVIEWER: [], SIAP_ACC: [] };
  for (const row of pending) groups[readinessOf(row, evaluations)].push(row.id);
  return groups;
}

const search = (text) => ({ OR: [
  { mahasiswa: { nama_lengkap: { contains: text, mode: 'insensitive' } } },
  { mahasiswa: { nim: { contains: text, mode: 'insensitive' } } },
  { versi_topik: { judul_penelitian: { contains: text, mode: 'insensitive' } } },
] });

/** Urutan perpanjangan per mahasiswa dan tahap: 1 + jumlah perpanjangan disetujui sebelumnya. */
async function extensionNumbers(db, rows) {
  const approved = await db.pengajuan.findMany({
    where: { jenis_pengajuan: EXTENSION_APPLICATION, status_pengajuan: 'ACC',
      mahasiswa_id: { in: [...new Set(rows.map((row) => row.mahasiswa_id))] } },
    select: { id: true, mahasiswa_id: true, tahap_akademik_id: true },
  });
  return (row) => 1 + approved.filter((item) => item.mahasiswa_id === row.mahasiswa_id &&
    item.tahap_akademik_id === row.tahap_akademik_id && item.id < row.id).length;
}

export async function listKaprodiExtensions(db, userId, query) {
  const prodiId = await resolveFinalisasiKpProdi(db, userId);
  const scope = { ...kaprodiScope(prodiId),
    ...(query.stage && { tahap_akademik: { kode_tahap: query.stage } }),
    ...(query.period && { periode_akademik_id: query.period }) };
  const pending = await db.pengajuan.findMany({ where: { ...scope, status_pengajuan: 'DIAJUKAN', status_pengerjaan: null },
    select: fullSelect, orderBy: { id: 'desc' }, take: MAX_EVALUATED });
  const evaluations = await evaluateAll(db, pending);
  const groups = groupByReadiness(pending, evaluations);

  const where = { ...scope,
    ...(query.status && { status_pengajuan: query.status }),
    ...(query.topic && { pilihan_topik: query.topic }),
    ...(query.fileStatus && { status_pemeriksaan_berkas: query.fileStatus }),
    ...(query.search && search(query.search)),
    ...(query.readiness && { id: { in: groups[query.readiness] } }) };
  const [rows, filteredTotal, total] = await db.$transaction([
    db.pengajuan.findMany({ where, select: { ...summarySelect, mahasiswa_id: true },
      orderBy: [{ diajukan_at: query.sort === 'lama' ? 'asc' : 'desc' }, { id: query.sort === 'lama' ? 'asc' : 'desc' }],
      skip: (query.page - 1) * query.limit, take: query.limit }),
    db.pengajuan.count({ where }), db.pengajuan.count({ where: scope }),
  ]);
  const numberOf = await extensionNumbers(db, rows);
  const items = rows.map(({ mahasiswa_id: _studentId, ...row }) => {
    const evaluation = evaluations.get(row.id);
    return { ...present(row), nomor_perpanjangan: numberOf({ ...row, mahasiswa_id: _studentId }),
      siap_acc: Boolean(evaluation) && !evaluation.blocker, alasan_belum_siap: evaluation?.blocker?.message ?? null,
      review: evaluation?.review ?? null };
  });
  const summary = { total, PERLU_DIPERIKSA: groups.PERLU_DIPERIKSA.length,
    MENUNGGU_REVIEWER: groups.MENUNGGU_REVIEWER.length, SIAP_ACC: groups.SIAP_ACC.length };
  return { items, summary,
    pagination: { page: query.page, limit: query.limit, total: filteredTotal,
      total_pages: Math.ceil(filteredTotal / query.limit) } };
}
