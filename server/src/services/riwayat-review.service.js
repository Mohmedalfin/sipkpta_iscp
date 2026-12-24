import { readPrivateDocument } from './data-diri.service.js';
import { PENUGASAN_REVIEWER_KP } from './penugasan-reviewer.service.js';
import {
  HASIL_REVIEW, ReviewKpError, activeReviewerResults, proposalRevisionNotes, reviewerProfile,
} from './review-proposal.service.js';
import { ensureReviewerPrivateStorage, reviewProposalIds } from './reviewer-stage.service.js';
import { EXTENSION_APPLICATION } from './shared/perpanjangan-rules.service.js';
import { assertPrivateStorage } from './shared/proposal-storage.service.js';

const { LAYAK, TIDAK_LAYAK } = HASIL_REVIEW;

const assignmentSelect = {
  id: true,
  pengajuan_id: true,
  status_penugasan: true,
  mulai_at: true,
  pengajuan: { select: {
    jenis_pengajuan: true, status_pengajuan: true, status_pengerjaan: true, versi_topik_id: true,
    mahasiswa: { select: { nim: true, nama_lengkap: true } },
    periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true, tanggal_mulai: true } },
    tahap_akademik: { select: { kode_tahap: true } },
    penugasan_dosen: { where: { jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF' }, select: { id: true }, take: 1 },
  } },
  review_proposal: { select: { riwayat_review: { select: {
    id: true, hasil_review: true, catatan_reviewer: true, reviewed_at: true,
    dokumen_pengajuan_id: true, lembar_review_dokumen_id: true,
    dokumen_pengajuan: { select: { nomor_versi: true, is_terkini: true, persyaratan_pengajuan_id: true } },
    versi_topik: { select: { judul_penelitian: true } },
  } } } },
};

/** Review proposal sudah tidak bisa diubah: pembimbing ditetapkan atau pengajuan sudah diputus/ditutup. */
function reviewLocked(application) {
  if (application.jenis_pengajuan === EXTENSION_APPLICATION) return application.status_pengajuan !== 'DIAJUKAN';
  return application.penugasan_dosen.length > 0 ||
    !['DIAJUKAN', 'ACC'].includes(application.status_pengajuan) ||
    ['SELESAI', 'DITUTUP'].includes(application.status_pengerjaan);
}

/**
 * Satu entri per pengajuan. Reviewer yang pernah dicabut lalu ditugaskan lagi punya lebih dari satu
 * penugasan; putarannya digabung dan diurutkan menurut waktu.
 */
function groupByApplication(assignments) {
  const groups = new Map();
  for (const assignment of assignments) {
    const group = groups.get(assignment.pengajuan_id) ??
      { pengajuan_id: assignment.pengajuan_id, application: assignment.pengajuan, assignments: [], rounds: [] };
    group.assignments.push(assignment);
    group.rounds.push(...(assignment.review_proposal?.riwayat_review ?? []));
    groups.set(assignment.pengajuan_id, group);
  }
  for (const group of groups.values()) {
    group.rounds.sort((a, b) => a.reviewed_at - b.reviewed_at || Number(a.id - b.id));
    group.active = group.assignments.find((row) => row.status_penugasan === PENUGASAN_REVIEWER_KP.AKTIF) ?? null;
  }
  return [...groups.values()].filter((group) => group.rounds.length);
}

/** Hal yang masih ditunggu dari sisi reviewer; null bila tidak ada. */
function followUp({ active, application, rounds }) {
  if (!active || reviewLocked(application)) return null;
  const latest = rounds.at(-1);
  if (!latest.dokumen_pengajuan.is_terkini) return 'VERSI_BARU';
  return latest.hasil_review === TIDAK_LAYAK ? 'MENUNGGU_REVISI' : null;
}

function summaryItem(group) {
  const { application, rounds } = group;
  const latest = rounds.at(-1);
  const { tanggal_mulai: _start, ...periode } = application.periode_akademik;
  return {
    pengajuan_id: group.pengajuan_id,
    mahasiswa: application.mahasiswa,
    tahap: application.tahap_akademik.kode_tahap,
    jenis_pengajuan: application.jenis_pengajuan,
    periode,
    judul: latest.versi_topik.judul_penelitian,
    status_pengajuan: application.status_pengajuan,
    hasil_saya: latest.hasil_review,
    nomor_versi: latest.dokumen_pengajuan.nomor_versi,
    jumlah_putaran: rounds.length,
    dinilai_at: latest.reviewed_at,
    tindak_lanjut: followUp(group),
    penugasan_aktif: Boolean(group.active),
  };
}

async function ownAssignments(db, userId, applicationId) {
  const dosen = await reviewerProfile(db, userId);
  return db.penugasanDosen.findMany({ where: {
    dosen_id: dosen.id, jenis_penugasan: PENUGASAN_REVIEWER_KP.JENIS,
    ...(applicationId ? { pengajuan_id: applicationId } : {}),
    pengajuan: { mahasiswa: { program_studi_id: dosen.program_studi_id }, status_pengajuan: { not: 'DRAFT' } },
    review_proposal: { is: { riwayat_review: { some: {} } } },
  }, select: assignmentSelect });
}

async function ownHistory(db, userId, applicationId) {
  const [group] = groupByApplication(await ownAssignments(db, userId, applicationId));
  if (!group) throw new ReviewKpError(404, 'REVIEW_HISTORY_NOT_FOUND', 'Riwayat review tidak ditemukan.');
  return group;
}

/**
 * Daftar proposal yang pernah dinilai reviewer yang login. Tidak bergantung pada jadwal review:
 * hasil dan catatan milik sendiri tetap terbaca.
 */
export async function listReviewHistory(db, userId, query) {
  const groups = groupByApplication(await ownAssignments(db, userId));
  const items = groups.map(summaryItem).sort((a, b) => b.dinilai_at - a.dinilai_at);
  const periods = new Map(groups.map(({ application }) => [application.periode_akademik.id, application.periode_akademik]));
  const keyword = query.q.toLowerCase();
  const filtered = items.filter((item) => (!query.tahap || item.tahap === query.tahap) &&
    (!query.periode || item.periode.id === query.periode) &&
    (!query.hasil || item.hasil_saya === query.hasil) &&
    (!keyword || [item.mahasiswa.nim, item.mahasiswa.nama_lengkap, item.judul]
      .some((value) => value?.toLowerCase().includes(keyword))));
  return {
    items: filtered.slice((query.page - 1) * query.limit, query.page * query.limit),
    summary: {
      pengajuan_dinilai: groups.length,
      putaran_review: groups.reduce((total, group) => total + group.rounds.length, 0),
      layak_tanpa_revisi: groups.filter((group) => group.rounds.every((round) => round.hasil_review === LAYAK)).length,
      menunggu_revisi: items.filter((item) => item.tindak_lanjut === 'MENUNGGU_REVISI').length,
    },
    periode: [...periods.values()].sort((a, b) => b.tanggal_mulai - a.tanggal_mulai)
      .map(({ tanggal_mulai: _start, ...period }) => period),
    pagination: { page: query.page, limit: query.limit, total: filtered.length,
      total_pages: Math.ceil(filtered.length / query.limit) },
  };
}

/**
 * Revisi mahasiswa yang boleh dilihat reviewer: versi setelah versi pertama yang ia nilai.
 * Setelah penugasan berakhir, hanya versi yang pernah ia nilai.
 */
async function studentRevisions(db, group, stage) {
  const reviewed = new Set(group.rounds.map((round) => round.dokumen_pengajuan_id));
  const versions = await db.dokumenPengajuan.findMany({ where: {
    pengajuan_id: group.pengajuan_id,
    persyaratan_pengajuan_id: { in: group.rounds.map((round) => round.dokumen_pengajuan.persyaratan_pengajuan_id) },
    nomor_versi: { gt: Math.min(...group.rounds.map((round) => round.dokumen_pengajuan.nomor_versi)) },
    ...(group.active ? {} : { id: { in: [...reviewed] } }),
  }, select: { id: true, nomor_versi: true, created_at: true } });
  const notes = await proposalRevisionNotes(db, versions.map((row) => row.id), stage, group.pengajuan_id,
    group.application.jenis_pengajuan === EXTENSION_APPLICATION);
  return versions.map((version) => ({
    jenis: 'REVISI', id: `revisi-${version.id}`, nomor_versi: version.nomor_versi, waktu: version.created_at,
    catatan: notes.find((note) => note.dokumen_pengajuan_id === version.id)?.catatan_perbaikan ?? null,
  }));
}

/** Jumlah reviewer aktif yang menyatakan layak pada proposal terkini (tanpa nama atau catatan mereka). */
async function reviewTeam(db, group, stage) {
  if (!group.active) return null;
  const [proposalId] = await reviewProposalIds(db, [group.pengajuan_id], stage);
  if (!proposalId) return null;
  const results = await activeReviewerResults(db, group.pengajuan_id, proposalId, group.application.versi_topik_id);
  return { jumlah_reviewer_aktif: results.length,
    jumlah_layak: results.filter((result) => result === LAYAK).length };
}

export async function getReviewHistoryDetail(db, userId, applicationId) {
  const group = await ownHistory(db, userId, applicationId);
  const stage = group.application.tahap_akademik.kode_tahap;
  const [revisions, tim] = await Promise.all([studentRevisions(db, group, stage), reviewTeam(db, group, stage)]);
  const reviews = group.rounds.map((round, index) => ({
    jenis: 'REVIEW', id: `review-${round.id}`, putaran_ke: index + 1, hasil_review: round.hasil_review,
    catatan: round.catatan_reviewer, waktu: round.reviewed_at,
    dokumen_pengajuan_id: round.dokumen_pengajuan_id, nomor_versi: round.dokumen_pengajuan.nomor_versi,
    lembar_review_dokumen_id: round.lembar_review_dokumen_id,
  }));
  return {
    pengajuan_id: applicationId,
    penugasan_aktif: Boolean(group.active),
    ditugaskan_at: (group.active ?? group.assignments.at(-1)).mulai_at,
    tim,
    kejadian: [...reviews, ...revisions].sort((a, b) => a.waktu - b.waktu),
  };
}

/** Unduhan hanya selama penugasan masih aktif. */
async function downloadableHistory(db, userId, applicationId) {
  const group = await ownHistory(db, userId, applicationId);
  if (!group.active) throw new ReviewKpError(403, 'ASSIGNMENT_REQUIRED', 'Penugasan Reviewer aktif diperlukan.');
  return group;
}

async function privateFile(document) {
  try {
    return { filename: document.nama_file_asli, bytes: await readPrivateDocument(document.storage_key) };
  } catch (error) {
    if (error?.code === 'DOCUMENT_NOT_FOUND') throw new ReviewKpError(404, error.code, error.message);
    throw error;
  }
}

function documentNotFound(message) {
  return new ReviewKpError(404, 'DOCUMENT_NOT_FOUND', message);
}

export async function downloadHistoryProposal(db, userId, applicationId, proposalId) {
  const group = await downloadableHistory(db, userId, applicationId);
  if (!group.rounds.some((round) => round.dokumen_pengajuan_id === proposalId)) {
    throw documentNotFound('Proposal tidak ditemukan.');
  }
  const proposal = await db.dokumenPengajuan.findUnique({ where: { id: proposalId },
    select: { dokumen: { select: { storage_key: true, nama_file_asli: true } } } });
  if (group.application.jenis_pengajuan === EXTENSION_APPLICATION) await assertPrivateStorage();
  else await ensureReviewerPrivateStorage(group.application.tahap_akademik.kode_tahap);
  return privateFile(proposal.dokumen);
}

export async function downloadHistorySheet(db, userId, applicationId, sheetId) {
  const group = await downloadableHistory(db, userId, applicationId);
  if (!group.rounds.some((round) => round.lembar_review_dokumen_id === sheetId)) {
    throw documentNotFound('Lembar review tidak ditemukan.');
  }
  const sheet = await db.dokumen.findUnique({ where: { id: sheetId },
    select: { storage_key: true, nama_file_asli: true } });
  await assertPrivateStorage();
  return privateFile(sheet);
}
