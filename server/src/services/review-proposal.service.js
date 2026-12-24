import { createNotifikasi, reviewerRecipients, studentRecipient } from './notifikasi.service.js';
import { createHash, randomUUID } from 'node:crypto';
import {
  readPrivateDocument, removePrivateDocument, validatePdfDocument, writePrivateDocument,
} from './data-diri.service.js';
import { serializable } from './pengajuan-kp.service.js';
import { PENUGASAN_REVIEWER_KP } from './penugasan-reviewer.service.js';
import { publishReviewChanges } from './realtime.service.js';
import { reconcileRegularSupervisor as reconcileIscpSupervisor } from './finalisasi-dispatch.service.js';
import { lockApplication } from './pengajuan-lock.service.js';
import { ensureReviewerPrivateStorage, reviewerApplicationScope, reviewerTaskScope, reviewProposalIds } from './reviewer-stage.service.js';
import { EXTENSION_APPLICATION, extensionProposalCode } from './shared/perpanjangan-rules.service.js';
import { withNewPdf } from './shared/pengajuan-file-version.service.js';
import { assertPrivateStorage } from './shared/proposal-storage.service.js';
import { academicApplicationScope } from './shared/academic-execution.service.js';
import { getStorageBucketName, getSupabaseClient, isSupabaseStorageConfigured } from './supabase-storage.service.js';
import { findReviewSchedules, scheduleStatus } from './konfigurasi-akademik.service.js';

export class ReviewKpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const HASIL_REVIEW = Object.freeze({
  LAYAK: 'LAYAK', TIDAK_LAYAK: 'TIDAK_LAYAK', BELUM_DIREVIEW: 'BELUM_DIREVIEW',
});
const { LAYAK, TIDAK_LAYAK, BELUM_DIREVIEW } = HASIL_REVIEW;
const MAX_ZIP_FILES = 50;
const MAX_ZIP_BYTES = 100 * 1024 * 1024;
const context = reviewerApplicationScope('KP');
const activeReviewer = { jenis_penugasan: PENUGASAN_REVIEWER_KP.JENIS,
  status_penugasan: PENUGASAN_REVIEWER_KP.AKTIF };

async function reviewWindows(db, stage, periodId) {
  const now = new Date();
  const schedules = (await findReviewSchedules(db, stage, periodId)).map((row) => ({
    periode_akademik_id: row.periode_akademik_id,
    tanggal_buka: row.tanggal_buka,
    tanggal_tutup: row.tanggal_tutup,
    status_jadwal: scheduleStatus(row, now),
  }));
  const open = schedules.filter(({ status_jadwal }) => status_jadwal === 'DIBUKA');
  return {
    periodIds: open.map(({ periode_akademik_id }) => periode_akademik_id),
    jadwal: open[0] ?? schedules.findLast((row) => row.status_jadwal === 'BELUM_DIBUKA') ?? schedules[0] ?? null,
  };
}

function reviewWindowClosed() {
  return new ReviewKpError(409, 'REVIEW_SCHEDULE_CLOSED', 'Jadwal review proposal belum dibuka atau sudah ditutup.');
}

export async function reviewerProfile(prisma, userId) {
  const dosen = await prisma.dosen.findFirst({ where: { user_id: userId,
    status_data: 'AKTIF', user: { status_akun: 'AKTIF',
      user_roles_diperoleh: { some: { role: { kode_peran: 'REVIEWER' } } } },
  }, select: { id: true, program_studi_id: true } });
  if (!dosen) throw new ReviewKpError(403, 'REVIEWER_UNAVAILABLE', 'Profil Reviewer tidak tersedia.');
  return dosen;
}

async function ownedStudent(prisma, userId) {
  const student = await prisma.mahasiswa.findFirst({ where: { user_id: userId,
    status_data: 'AKTIF', user: { status_akun: 'AKTIF' } },
  select: { id: true } });
  if (!student) throw new ReviewKpError(404, 'STUDENT_NOT_FOUND', 'Mahasiswa tidak ditemukan.');
  return student;
}

async function reviewerAssignment(prisma, userId, applicationId, stage = 'KP') {
  const dosen = await reviewerProfile(prisma, userId);
  const row = await prisma.penugasanDosen.findFirst({ where: {
    pengajuan_id: applicationId, dosen_id: dosen.id, ...activeReviewer,
    pengajuan: { ...reviewerTaskScope(stage), mahasiswa: { program_studi_id: dosen.program_studi_id },
      status_pengajuan: { not: 'DRAFT' },
      ...(stage !== 'KP' ? { diajukan_at: { not: null } } : {}) },
  }, select: { id: true, pengajuan_id: true, dosen_id: true,
    pengajuan: { select: { periode_akademik_id: true, jenis_pengajuan: true } } } });
  if (!row) throw new ReviewKpError(403, 'ASSIGNMENT_REQUIRED', 'Penugasan Reviewer aktif diperlukan.');
  const { periodIds } = await reviewWindows(prisma, stage, row.pengajuan.periode_akademik_id);
  if (!periodIds.length) throw reviewWindowClosed();
  return row;
}

async function studentApplication(prisma, userId, applicationId, includeApprovedExtensions = false, stage = 'KP') {
  const student = await ownedStudent(prisma, userId);
  const item = await prisma.pengajuan.findFirst({ where: { id: applicationId,
    mahasiswa_id: student.id, ...(includeApprovedExtensions ? academicApplicationScope(stage) : context) },
  select: { id: true, jenis_pengajuan: true, pilihan_topik: true, status_pengajuan: true, versi_topik_id: true,
    status_pemeriksaan_berkas: true, status_pemeriksaan_akademik: true } });
  if (!item) throw new ReviewKpError(404, 'APPLICATION_NOT_FOUND', 'Pengajuan tidak ditemukan.');
  return item;
}

async function currentProposal(prisma, applicationId, stage = 'KP') {
  const proposalIds = await reviewProposalIds(prisma, [applicationId], stage);
  const proposal = await prisma.dokumenPengajuan.findFirst({ where: {
    pengajuan_id: applicationId, is_terkini: true,
    id: { in: proposalIds },
  }, select: { id: true, nomor_versi: true, persyaratan_pengajuan_id: true,
    created_at: true, dokumen: { select: { storage_key: true, nama_file_asli: true,
      mime_type: true, ukuran_bytes: true } } } });
  if (!proposal) throw new ReviewKpError(409, 'PROPOSAL_UNAVAILABLE', 'Proposal terkini tidak tersedia.');
  return proposal;
}

async function latestOnVersion(prisma, assignmentId, proposalId, topicVersionId) {
  return prisma.riwayatReview.findFirst({ where: {
    review_proposal: { penugasan_dosen_id: assignmentId },
    dokumen_pengajuan_id: proposalId, versi_topik_id: topicVersionId,
  }, orderBy: [{ putaran_ke: 'desc' }, { id: 'desc' }], select: {
    id: true, hasil_review: true, catatan_reviewer: true, reviewed_at: true,
    dokumen_pengajuan_id: true, versi_topik_id: true,
  } });
}

function publicHistory(row) {
  const { lembar_review_dokumen_id: sheetId, ...record } = row;
  return { ...record, id: row.id.toString(), ...(sheetId && { lembar_review_dokumen_id: sheetId }) };
}

export async function proposalRevisionNotes(prisma, proposalIds, stage = 'KP', applicationId, extension = false) {
  if (!proposalIds.length) return [];
  if (extension) {
    const rows = await prisma.auditLog.findMany({ where: { aksi: 'PERPANJANGAN_REVISI_PROPOSAL',
      entitas: 'DokumenPengajuan', entitas_id: { in: proposalIds.map((id) => BigInt(id)) } },
    select: { entitas_id: true, keterangan: true } });
    return rows.map((row) => ({ dokumen_pengajuan_id: Number(row.entitas_id), catatan_perbaikan: row.keterangan }));
  }
  if (stage !== 'KP') {
    const rows = await prisma.auditLog.findMany({ where: {
      aksi: `${stage}_REVISI_PROPOSAL`, entitas: 'Pengajuan', entitas_id: BigInt(applicationId),
    }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { data_sesudah: true, created_at: true } });
    return rows.filter((row) => proposalIds.includes(row.data_sesudah?.dokumen_pengajuan_id)).map((row) => ({
      dokumen_pengajuan_id: row.data_sesudah.dokumen_pengajuan_id,
      catatan_perbaikan: row.data_sesudah.catatan ?? null, created_at: row.created_at,
    }));
  }
  const rows = await prisma.auditLog.findMany({ where: {
    aksi: 'KP_REVISI_PROPOSAL', entitas: 'DokumenPengajuan',
    entitas_id: { in: proposalIds.map((id) => BigInt(id)) },
  }, orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
  select: { entitas_id: true, keterangan: true, created_at: true, data_sesudah: true } });
  return rows.map((row) => ({
    dokumen_pengajuan_id: Number(row.entitas_id),
    nomor_versi: row.data_sesudah?.nomor_versi ?? null,
    catatan_perbaikan: row.keterangan,
    created_at: row.created_at,
  }));
}

async function task(prisma, assignmentId, stage, proposal) {
  const row = await prisma.penugasanDosen.findUnique({ where: { id: assignmentId }, select: {
    id: true, pengajuan_id: true, pengajuan: { select: {
      id: true, jenis_pengajuan: true, status_pengajuan: true, diajukan_at: true, versi_topik_id: true,
      ...(stage !== 'KP' ? { status_pengerjaan: true, penugasan_dosen: {
        where: { jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF' }, select: { id: true }, take: 1,
      } } : {}),
      mahasiswa: { select: { nim: true, nama_lengkap: true } },
      periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true } },
      versi_topik: { select: { judul_penelitian: true } },
    } },
  } });
  const review = await latestOnVersion(prisma, row.id, proposal.id,
    row.pengajuan.versi_topik_id);
  return taskSummary(row, proposal, review, stage);
}

function taskSummary(row, proposal, review, stage) {
  const extension = row.pengajuan.jenis_pengajuan === EXTENSION_APPLICATION;
  const locked = extension ? row.pengajuan.status_pengajuan !== 'DIAJUKAN' : stage !== 'KP' &&
    (row.pengajuan.penugasan_dosen.length || ['SELESAI', 'DITUTUP'].includes(row.pengajuan.status_pengerjaan));
  return { pengajuan_id: row.pengajuan_id, mahasiswa: row.pengajuan.mahasiswa,
    judul: row.pengajuan.versi_topik?.judul_penelitian ?? null,
    periode: row.pengajuan.periode_akademik,
    status_pengajuan: row.pengajuan.status_pengajuan,
    diajukan_at: row.pengajuan.diajukan_at,
    versi_proposal: { id: proposal.id, nomor_versi: proposal.nomor_versi,
      versi_topik_id: row.pengajuan.versi_topik_id },
    proposal_updated_at: proposal.created_at,
    review_saya: review?.hasil_review ?? BELUM_DIREVIEW,
    ...(stage !== 'KP' || extension ? { tahap: stage } : {}),
    ...(extension ? { jenis_pengajuan: EXTENSION_APPLICATION } : {}),
    eligible_layak_bulk: !locked && !review && ['DIAJUKAN', 'ACC'].includes(row.pengajuan.status_pengajuan),
    alasan_tidak_eligible: locked ? 'Review sudah terkunci.' : review ? 'Sudah dinilai pada versi ini.'
      : ['DIAJUKAN', 'ACC'].includes(row.pengajuan.status_pengajuan)
        ? null : 'Pengajuan tidak dapat direview.' };
}

export async function listReviewerTasks(prisma, userId, query) {
  const stage = query.tahap ?? 'KP';
  const dosen = await reviewerProfile(prisma, userId);
  const { periodIds, jadwal } = await reviewWindows(prisma, stage, query.periode);
  const assignments = periodIds.length ? await prisma.penugasanDosen.findMany({ where: {
    dosen_id: dosen.id, ...activeReviewer,
    pengajuan: { ...reviewerTaskScope(stage), mahasiswa: { program_studi_id: dosen.program_studi_id },
      status_pengajuan: { not: 'DRAFT' },
      ...(stage !== 'KP' ? { diajukan_at: { not: null } } : {}),
      periode_akademik_id: { in: periodIds } },
  }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }], select: {
    id: true, pengajuan_id: true, pengajuan: { select: {
      id: true, jenis_pengajuan: true, status_pengajuan: true, diajukan_at: true, versi_topik_id: true,
      ...(stage !== 'KP' ? { status_pengerjaan: true, penugasan_dosen: {
        where: { jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF' }, select: { id: true }, take: 1,
      } } : {}),
      mahasiswa: { select: { nim: true, nama_lengkap: true } },
      periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true } },
      versi_topik: { select: { judul_penelitian: true } },
    } },
  } }) : [];
  const applicationIds = [...new Set(assignments.map((row) => row.pengajuan_id))];
  const proposalIds = await reviewProposalIds(prisma, applicationIds, stage);
  const proposals = applicationIds.length ? await prisma.dokumenPengajuan.findMany({ where: {
    pengajuan_id: { in: applicationIds }, is_terkini: true,
    id: { in: proposalIds },
  }, orderBy: { id: 'asc' }, select: { id: true, pengajuan_id: true,
    nomor_versi: true, created_at: true } }) : [];
  const proposalByApplication = new Map(proposals.map((row) => [row.pengajuan_id, row]));
  const reviews = proposals.length ? await prisma.riwayatReview.findMany({ where: {
    review_proposal: { penugasan_dosen_id: { in: assignments.map((row) => row.id) } },
    dokumen_pengajuan_id: { in: proposals.map((row) => row.id) },
  }, orderBy: [{ putaran_ke: 'desc' }, { id: 'desc' }], select: {
    id: true, hasil_review: true, dokumen_pengajuan_id: true, versi_topik_id: true,
    review_proposal: { select: { penugasan_dosen_id: true } },
  } }) : [];
  const reviewByAssignment = new Map();
  const assignmentById = new Map(assignments.map((row) => [row.id, row]));
  for (const review of reviews) {
    const assignmentId = review.review_proposal.penugasan_dosen_id;
    const assignment = assignmentById.get(assignmentId);
    if (!assignment || reviewByAssignment.has(assignmentId) ||
      review.dokumen_pengajuan_id !== proposalByApplication.get(assignment.pengajuan_id)?.id ||
      review.versi_topik_id !== assignment.pengajuan.versi_topik_id) continue;
    reviewByAssignment.set(assignmentId, review);
  }
  const tasks = assignments.flatMap((row) => {
    const proposal = proposalByApplication.get(row.pengajuan_id);
    if (!proposal && (stage !== 'KP' || row.pengajuan.jenis_pengajuan === EXTENSION_APPLICATION)) return [];
    if (!proposal) throw new ReviewKpError(409, 'PROPOSAL_UNAVAILABLE', 'Proposal terkini tidak tersedia.');
    return [taskSummary(row, proposal, reviewByAssignment.get(row.id), stage)];
  });
  const filtered = tasks.filter((item) => (!query.q || [item.mahasiswa.nim,
    item.mahasiswa.nama_lengkap, item.judul].some((value) =>
    value?.toLowerCase().includes(query.q.toLowerCase()))) &&
    (!query.status_review || item.review_saya === query.status_review));
  return { jadwal_review: jadwal, items: filtered.slice((query.page - 1) * query.limit, query.page * query.limit),
    summary: tasks.reduce((out, item) => {
      out[item.review_saya] += 1;
      return out;
    }, { BELUM_DIREVIEW: 0, LAYAK: 0, TIDAK_LAYAK: 0 }),
    pagination: { page: query.page, limit: query.limit, total: filtered.length,
      total_pages: Math.ceil(filtered.length / query.limit) },
    jumlah_eligible_bulk: filtered.filter((item) => item.eligible_layak_bulk).length };
}

async function reviewHistory(prisma, assignmentId) {
  const rows = await prisma.riwayatReview.findMany({ where: {
    review_proposal: { penugasan_dosen_id: assignmentId },
  }, orderBy: [{ putaran_ke: 'asc' }, { id: 'asc' }], select: {
    id: true, putaran_ke: true, dokumen_pengajuan_id: true, versi_topik_id: true,
    hasil_review: true, catatan_reviewer: true, reviewed_at: true, lembar_review_dokumen_id: true,
  } });
  return rows.map(publicHistory);
}

export async function activeReviewerResults(db, applicationId, proposalId, topicVersionId) {
  const assignments = await db.penugasanDosen.findMany({ where: { pengajuan_id: applicationId, ...activeReviewer }, select: {
    review_proposal: { select: { riwayat_review: {
      where: { dokumen_pengajuan_id: proposalId, versi_topik_id: topicVersionId },
      orderBy: [{ putaran_ke: 'desc' }, { id: 'desc' }], take: 1, select: { hasil_review: true },
    } } },
  } });
  return assignments.map((row) => row.review_proposal?.riwayat_review[0]?.hasil_review ?? BELUM_DIREVIEW);
}

export async function getReviewerTask(prisma, userId, applicationId, stage = 'KP') {
  const assignment = await reviewerAssignment(prisma, userId, applicationId, stage);
  const proposal = await currentProposal(prisma, applicationId, stage);
  const item = await task(prisma, assignment.id, stage, proposal);
  const [history, active, revisionNotes] = await Promise.all([
    reviewHistory(prisma, assignment.id),
    activeReviewerResults(prisma, applicationId, proposal.id, item.versi_proposal.versi_topik_id),
    proposalRevisionNotes(prisma, [proposal.id], stage, applicationId,
      assignment.pengajuan.jenis_pengajuan === EXTENSION_APPLICATION),
  ]);
  const approved = active.filter((result) => result === LAYAK).length;
  return { ...item, proposal: { id: proposal.id, nomor_versi: proposal.nomor_versi,
    nama_file_asli: proposal.dokumen.nama_file_asli,
    ukuran_bytes: Number(proposal.dokumen.ukuran_bytes),
    catatan_perbaikan: revisionNotes[0]?.catatan_perbaikan ?? null },
    riwayat_saya: history, rekap: { jumlah_reviewer_aktif: active.length,
      jumlah_layak_versi_terkini: approved,
      review_selesai: active.length > 0 && approved === active.length } };
}

export async function getReviewerHistory(prisma, userId, applicationId, stage = 'KP') {
  const assignment = await reviewerAssignment(prisma, userId, applicationId, stage);
  return { items: await reviewHistory(prisma, assignment.id) };
}

export async function downloadReviewerProposal(prisma, userId, applicationId, stage = 'KP', expectedProposalId) {
  const assignment = await reviewerAssignment(prisma, userId, applicationId, stage);
  const proposal = await currentProposal(prisma, applicationId, stage);
  if (expectedProposalId !== undefined && proposal.id !== expectedProposalId) {
    throw new ReviewKpError(409, 'STALE_PROPOSAL', 'Versi proposal berubah. Muat ulang detail.');
  }
  if (assignment.pengajuan.jenis_pengajuan === EXTENSION_APPLICATION) await assertPrivateStorage();
  else await ensureReviewerPrivateStorage(stage);
  try { return { bytes: await readPrivateDocument(proposal.dokumen.storage_key),
    filename: proposal.dokumen.nama_file_asli }; }
  catch (error) {
    if (error?.code === 'DOCUMENT_NOT_FOUND') {
      throw new ReviewKpError(404, error.code, error.message);
    }
    throw error;
  }
}

export async function downloadReviewerSheet(prisma, userId, applicationId, sheetId, stage) {
  const assignment = await reviewerAssignment(prisma, userId, applicationId, stage);
  const item = assignment.pengajuan.jenis_pengajuan === EXTENSION_APPLICATION &&
    await prisma.riwayatReview.findFirst({ where: { lembar_review_dokumen_id: sheetId,
      review_proposal: { penugasan_dosen_id: assignment.id } }, select: { lembar_review: {
        select: { storage_key: true, nama_file_asli: true },
      } } });
  if (!item?.lembar_review) throw new ReviewKpError(404, 'DOCUMENT_NOT_FOUND', 'Lembar review tidak ditemukan.');
  await assertPrivateStorage();
  return { filename: item.lembar_review.nama_file_asli, bytes: await readPrivateDocument(item.lembar_review.storage_key) };
}

async function lock(prisma, id) {
  await prisma.$queryRaw`SELECT pg_advisory_xact_lock(20261108, ${id}::int) IS NULL AS locked`;
}

async function requireReviewMutable(tx, id) {
  const assigned = await tx.penugasanDosen.findFirst({ where: {
    pengajuan_id: id, jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF',
  }, select: { id: true } });
  if (assigned) throw new ReviewKpError(409, 'APPLICATION_FINALIZED',
    'Pembimbing sudah ditetapkan; review proposal awal terkunci.');
}

async function reviewOne(tx, userId, id, expectedProposalId, expectedTopicId, result, note, stage, sheet) {
  const assignment = await reviewerAssignment(tx, userId, id, stage);
  const extension = assignment.pengajuan.jenis_pengajuan === EXTENSION_APPLICATION;
  await requireReviewMutable(tx, id);
  const application = await tx.pengajuan.findUnique({ where: { id },
    select: { status_pengajuan: true, status_pengerjaan: true, versi_topik_id: true, topik_penelitian_id: true,
      versi_topik: { select: { topik_penelitian_id: true } } } });
  if (extension ? application.status_pengajuan !== 'DIAJUKAN' || application.status_pengerjaan :
    !['DIAJUKAN', 'ACC'].includes(application.status_pengajuan) ||
      stage !== 'KP' && ['SELESAI', 'DITUTUP'].includes(application.status_pengerjaan)) {
    throw new ReviewKpError(409, 'APPLICATION_LOCKED', 'Pengajuan tidak dapat direview.');
  }
  const proposal = await currentProposal(tx, id, stage);
  if ((stage !== 'KP' || extension) && (!application.versi_topik_id ||
      application.versi_topik?.topik_penelitian_id !== application.topik_penelitian_id)) {
    throw new ReviewKpError(409, 'PROPOSAL_UNAVAILABLE', 'Versi topik ISCP tidak tersedia.');
  }
  if (proposal.dokumen.mime_type !== 'application/pdf') {
    throw new ReviewKpError(409, 'INVALID_PROPOSAL', 'Dokumen proposal bukan PDF yang sah.');
  }
  if (proposal.id !== expectedProposalId || application.versi_topik_id !== expectedTopicId) {
    throw new ReviewKpError(409, 'STALE_PROPOSAL', 'Versi proposal berubah. Muat ulang detail.');
  }
  const existing = await latestOnVersion(tx, assignment.id, proposal.id,
    application.versi_topik_id);
  if (existing) {
    if (!sheet && existing.hasil_review === result && existing.catatan_reviewer === note) {
      return { pengajuan_id: id, result: 'already_reviewed', hasil_review: result,
        ...(extension ? { jenis_pengajuan: EXTENSION_APPLICATION } : {}) };
    }
    throw new ReviewKpError(409, 'REVIEW_ALREADY_FINAL', 'Hasil pada versi ini sudah final.');
  }
  const review = await tx.reviewProposal.upsert({ where: {
    penugasan_dosen_id: assignment.id,
  }, create: { penugasan_dosen_id: assignment.id, status_review: result,
    hasil_review: result, catatan_akhir: note, mulai_review_at: new Date(),
    selesai_review_at: new Date() },
  update: { status_review: result, hasil_review: result, catatan_akhir: note,
    selesai_review_at: new Date() }, select: { id: true } });
  const count = await tx.riwayatReview.count({ where: { review_proposal_id: review.id } });
  if (count >= 32767) throw new ReviewKpError(409, 'REVIEW_LIMIT', 'Batas putaran review tercapai.');
  const sheetId = sheet ? (await tx.dokumen.create({ data: { ...sheet, diunggah_oleh_user_id: userId },
    select: { id: true } })).id : null;
  const history = await tx.riwayatReview.create({ data: {
    review_proposal_id: review.id, putaran_ke: count + 1,
    dokumen_pengajuan_id: proposal.id, versi_topik_id: application.versi_topik_id,
    hasil_review: result, catatan_reviewer: note, direview_oleh_user_id: userId,
    ...(sheetId !== null && { lembar_review_dokumen_id: sheetId }),
    reviewed_at: new Date(),
  }, select: { id: true, putaran_ke: true } });
  if (stage !== 'KP' || extension) await tx.pengajuan.update({ where: { id }, data: { updated_at: new Date() } });
  if (stage === 'KP' && !extension) await createNotifikasi(tx, { kategori: 'REVIEW_PROPOSAL_KP',
    judul: 'Hasil review proposal KP',
    pesan: result === 'LAYAK' ? 'Proposal KP dinyatakan layak oleh Reviewer.'
      : 'Proposal KP memerlukan revisi.',
    route: '/mahasiswa/pengajuan/kp', actorUserId: userId,
    recipientIds: [await studentRecipient(tx, id)],
  });
  if (extension) await createNotifikasi(tx, { kategori: 'REVIEW_PROPOSAL_PERPANJANGAN',
    judul: `Hasil review perpanjangan ${stage}`,
    pesan: result === LAYAK ? 'Proposal perpanjangan dinyatakan layak.' : 'Proposal perpanjangan memerlukan revisi.',
    route: '/mahasiswa/dashboard', actorUserId: userId, recipientIds: [await studentRecipient(tx, id)] });
  const finalisasi = !extension && stage !== 'KP' && result === LAYAK && application.status_pengajuan === 'ACC'
    ? await reconcileIscpSupervisor(tx, id, userId, stage) : null;
  return { pengajuan_id: id, result: 'created', hasil_review: result, ...(finalisasi ? { finalisasi } : {}),
    ...(stage !== 'KP' || extension ? { dokumen_pengajuan_id: proposal.id, versi_topik_id: application.versi_topik_id } : {}),
    ...(extension ? { jenis_pengajuan: EXTENSION_APPLICATION, ...(sheetId !== null && { lembar_review_dokumen_id: sheetId }) } : {}),
    riwayat_id: history.id.toString(), putaran_ke: history.putaran_ke };
}

export async function submitReviewerReview(prisma, userId, id, input, stage = 'KP') {
  const run = (sheet) => serializable(prisma, async (tx) => {
    await lockApplication(tx, id);
    return reviewOne(tx, userId, id, input.expected_dokumen_pengajuan_id,
      input.expected_versi_topik_id, input.hasil_review, input.catatan_reviewer, stage, sheet);
  });
  if (input.sheet) {
    const assignment = await reviewerAssignment(prisma, userId, id, stage);
    if (assignment.pengajuan.jenis_pengajuan !== EXTENSION_APPLICATION) {
      throw new ReviewKpError(422, 'REVIEW_SHEET_UNAVAILABLE', 'Lembar review ini tersedia untuk perpanjangan.');
    }
  }
  const result = input.sheet ? await withNewPdf(input.sheet, { format_diizinkan: ['pdf'], maks_ukuran_mb: 5 }, run, 'lembar review') : await run();
  if (result.result === 'created' && result.jenis_pengajuan !== EXTENSION_APPLICATION) await publishReviewChanges(prisma, [id]);
  return result;
}

export async function markReviewerProposalsLayakBulk(prisma, userId, items, stage = 'KP') {
  const result = await serializable(prisma, async (tx) => {
    const results = [];
    for (const item of [...items].sort((a, b) => a.pengajuan_id - b.pengajuan_id)) {
      await lockApplication(tx, item.pengajuan_id);
      try {
        const expectedTopic = stage !== 'KP' ? item.expected_versi_topik_id
          : (await tx.pengajuan.findUnique({ where: { id: item.pengajuan_id },
            select: { versi_topik_id: true } }))?.versi_topik_id;
        results.push(await reviewOne(tx, userId, item.pengajuan_id,
          item.expected_dokumen_pengajuan_id, expectedTopic, LAYAK, null, stage));
      } catch (error) {
        if (error instanceof ReviewKpError) error.details = [{ pengajuan_id: item.pengajuan_id,
          code: error.code }];
        throw error;
      }
    }
    const created = results.filter((row) => row.result === 'created');
    const regularIds = created.some((row) => row.jenis_pengajuan !== EXTENSION_APPLICATION)
      ? results.filter((row) => row.jenis_pengajuan !== EXTENSION_APPLICATION).map((row) => row.pengajuan_id) : [];
    return { created: created.length, regularIds,
      already_layak: results.filter((row) => row.result === 'already_reviewed').length,
      total: results.length };
  });
  const { regularIds, ...summary } = result;
  if (regularIds.length) await publishReviewChanges(prisma, regularIds);
  return summary;
}

/** Catatan review proposal milik mahasiswa; bentuk respons sama untuk KP, ISCP, dan TA. */
export async function getOwnStageReviews(prisma, userId, id, stage = 'KP') {
  return stageReviews(prisma, await studentApplication(prisma, userId, id, true, stage), id, stage);
}

/** Review proposal perpanjangan milik mahasiswa, termasuk yang masih diproses Kaprodi. */
export async function getOwnExtensionReviews(prisma, userId, id) {
  const student = await ownedStudent(prisma, userId);
  const application = await prisma.pengajuan.findFirst({
    where: { id, mahasiswa_id: student.id, jenis_pengajuan: EXTENSION_APPLICATION, status_pengajuan: { not: 'DRAFT' } },
    select: { id: true, jenis_pengajuan: true, pilihan_topik: true, status_pengajuan: true, versi_topik_id: true,
      tahap_akademik: { select: { kode_tahap: true } } },
  });
  if (!application) throw new ReviewKpError(404, 'APPLICATION_NOT_FOUND', 'Pengajuan tidak ditemukan.');
  return stageReviews(prisma, application, id, application.tahap_akademik.kode_tahap);
}

async function stageReviews(prisma, application, id, stage) {
  const extension = application.jenis_pengajuan === EXTENSION_APPLICATION;
  if (extension && application.pilihan_topik === 'LANJUT') {
    return { pengajuan_id: id, versi_proposal: null, dokumen_pengajuan_id: null, items: [], riwayat_revisi: [],
      reviewRequired: false, rekap: { jumlah_reviewer_aktif: 0, jumlah_layak_versi_terkini: 0, review_selesai: false } };
  }
  const proposal = await currentProposal(prisma, id, stage);
  const [assignments, proposalVersions] = await Promise.all([
    prisma.penugasanDosen.findMany({ where: {
    pengajuan_id: id, jenis_penugasan: PENUGASAN_REVIEWER_KP.JENIS,
  }, select: { id: true, status_penugasan: true,
    dosen: { select: { id: true, nama_lengkap: true } },
    review_proposal: { select: { riwayat_review: { orderBy: { putaran_ke: 'asc' },
      select: { id: true, putaran_ke: true, dokumen_pengajuan_id: true,
        versi_topik_id: true, hasil_review: true, catatan_reviewer: true,
        reviewed_at: true } } } },
  } }),
    prisma.dokumenPengajuan.findMany({ where: { pengajuan_id: id,
      persyaratan_pengajuan: { jenis_dokumen: { kode_jenis: extensionProposalCode(stage) } },
    }, select: { id: true } }),
  ]);
  const revisionNotes = await proposalRevisionNotes(prisma, proposalVersions.map((row) => row.id), stage, id, extension);
  const items = assignments.map((row) => {
    const history = row.review_proposal?.riwayat_review ?? [];
    const current = history.find((event) => event.dokumen_pengajuan_id === proposal.id &&
      event.versi_topik_id === application.versi_topik_id);
    return { penugasan_id: row.id, reviewer: row.dosen,
      status_penugasan: row.status_penugasan,
      hasil_versi_terkini: row.status_penugasan === PENUGASAN_REVIEWER_KP.AKTIF
        ? current?.hasil_review ?? BELUM_DIREVIEW : null,
      riwayat: history.map(publicHistory) };
  });
  const active = items.filter((row) => row.status_penugasan === PENUGASAN_REVIEWER_KP.AKTIF);
  return { pengajuan_id: id, versi_proposal: proposal.nomor_versi,
    dokumen_pengajuan_id: proposal.id, items, riwayat_revisi: revisionNotes,
    rekap: { jumlah_reviewer_aktif: active.length,
      jumlah_layak_versi_terkini: active.filter((row) => row.hasil_versi_terkini === LAYAK).length,
      review_selesai: active.length > 0 && active.every((row) => row.hasil_versi_terkini === LAYAK) } };
}

export async function reviseOwnKpProposal(prisma, userId, id, expectedProposalId, file, revisionNote = null) {
  await studentApplication(prisma, userId, id);
  const initial = await currentProposal(prisma, id);
  if (initial.id !== expectedProposalId) {
    throw new ReviewKpError(409, 'STALE_PROPOSAL', 'Versi proposal berubah.');
  }
  const requirement = await prisma.persyaratanPengajuan.findUnique({
    where: { id: initial.persyaratan_pengajuan_id },
    select: { id: true, is_aktif: true, jenis_dokumen: { select: {
      is_aktif: true, kode_jenis: true, format_diizinkan: true, maks_ukuran_mb: true } } },
  });
  if (!requirement?.is_aktif || !requirement.jenis_dokumen.is_aktif ||
      requirement.jenis_dokumen.kode_jenis !== 'PROPOSAL_KP') {
    throw new ReviewKpError(409, 'REQUIREMENT_CHANGED', 'Persyaratan proposal berubah.');
  }
  let originalName;
  try { originalName = await validatePdfDocument(file, requirement.jenis_dokumen, 10 * 1024 * 1024); }
  catch (error) {
    if (Number.isInteger(error?.status)) throw new ReviewKpError(error.status, error.code, error.message);
    throw error;
  }
  const storageKey = `pengajuan/${randomUUID()}.pdf`;
  if (isSupabaseStorageConfigured()) {
    const { data: bucket, error } = await getSupabaseClient().storage.getBucket(getStorageBucketName());
    if (error || bucket?.public !== false) {
      throw new ReviewKpError(503, 'PRIVATE_STORAGE_UNAVAILABLE', 'Penyimpanan proposal privat tidak tersedia.');
    }
  }
  try {
    await writePrivateDocument(storageKey, file.buffer);
    const result = await serializable(prisma, async (tx) => {
      await lock(tx, id);
      await requireReviewMutable(tx, id);
      const application = await studentApplication(tx, userId, id);
      if (!['DIAJUKAN', 'ACC'].includes(application.status_pengajuan)) {
        throw new ReviewKpError(409, 'APPLICATION_LOCKED', 'Pengajuan tidak dapat direvisi.');
      }
      const current = await currentProposal(tx, id);
      if (current.id !== expectedProposalId) {
        throw new ReviewKpError(409, 'STALE_PROPOSAL', 'Versi proposal berubah.');
      }
      const results = await activeReviewerResults(tx, id, current.id, application.versi_topik_id);
      if (!results.includes(TIDAK_LAYAK)) {
        throw new ReviewKpError(409, 'REVISION_NOT_ALLOWED',
          'Belum ada hasil TIDAK_LAYAK pada proposal terkini.');
      }
      await tx.dokumenPengajuan.update({ where: { id: current.id }, data: { is_terkini: false } });
      const document = await tx.dokumen.create({ data: {
        diunggah_oleh_user_id: userId, nama_file_asli: originalName,
        storage_key: storageKey, mime_type: 'application/pdf',
        ukuran_bytes: BigInt(file.buffer.length),
        checksum_sha256: createHash('sha256').update(file.buffer).digest('hex'),
      }, select: { id: true } });
      const next = await tx.dokumenPengajuan.create({ data: {
        pengajuan_id: id, persyaratan_pengajuan_id: current.persyaratan_pengajuan_id,
        dokumen_id: document.id, nomor_versi: current.nomor_versi + 1,
      }, select: { id: true, nomor_versi: true } });
      await tx.auditLog.create({ data: {
        aktor_user_id: userId, aksi: 'KP_REVISI_PROPOSAL',
        entitas: 'DokumenPengajuan', entitas_id: BigInt(next.id),
        data_sebelum: { dokumen_pengajuan_id: current.id, nomor_versi: current.nomor_versi },
        data_sesudah: { dokumen_pengajuan_id: next.id, nomor_versi: next.nomor_versi,
          pengajuan_id: id },
        keterangan: revisionNote,
      } });
      await createNotifikasi(tx, { kategori: 'REVISI_PROPOSAL_KP',
        judul: 'Revisi proposal KP baru',
        pesan: 'Mahasiswa telah mengirim revisi proposal KP.',
        route: '/reviewer/review-kp', actorUserId: userId,
        recipientIds: await reviewerRecipients(tx, id),
      });
      return { pengajuan_id: id, dokumen_pengajuan_id: next.id,
        nomor_versi: next.nomor_versi, catatan_perbaikan: revisionNote };
    });
    await publishReviewChanges(prisma, [id]);
    return result;
  } catch (error) {
    try { await removePrivateDocument(storageKey, { strict: true }); }
    catch { console.error('Gagal membersihkan revisi proposal setelah transaksi gagal.'); }
    throw error;
  }
}

export async function prepareReviewerProposalZip(prisma, userId, scope, selectedIds, stage = 'KP') {
  const dosen = await reviewerProfile(prisma, userId);
  const { periodIds } = await reviewWindows(prisma, stage);
  if (!periodIds.length) throw reviewWindowClosed();
  const ids = scope === 'ALL_ASSIGNED'
    ? (await prisma.penugasanDosen.findMany({ where: { dosen_id: dosen.id,
      ...activeReviewer, pengajuan: { ...reviewerTaskScope(stage),
        periode_akademik_id: { in: periodIds }, status_pengajuan: { not: 'DRAFT' },
        ...(stage !== 'KP' ? { diajukan_at: { not: null } } : {}),
        mahasiswa: { program_studi_id: dosen.program_studi_id } } },
    select: { pengajuan_id: true }, orderBy: { pengajuan_id: 'asc' },
    take: MAX_ZIP_FILES + 1 })).map((row) => row.pengajuan_id)
    : selectedIds;
  if (!ids.length) throw new ReviewKpError(422, 'NO_PROPOSALS', 'Tidak ada proposal untuk diunduh.');
  if (ids.length > MAX_ZIP_FILES) throw new ReviewKpError(413, 'ZIP_LIMIT', 'Maksimal 50 proposal per ZIP.');
  await ensureReviewerPrivateStorage(stage);
  const entries = [];
  let totalBytes = 0;
  let actualBytes = 0;
  for (const id of ids) {
    const assignment = await reviewerAssignment(prisma, userId, id, stage);
    if (stage === 'KP' && assignment.pengajuan.jenis_pengajuan === EXTENSION_APPLICATION) await assertPrivateStorage();
    const proposal = await currentProposal(prisma, id, stage);
    if (proposal.dokumen.mime_type !== 'application/pdf') {
      throw new ReviewKpError(409, 'INVALID_PROPOSAL', 'Dokumen proposal bukan PDF yang sah.');
    }
    totalBytes += Number(proposal.dokumen.ukuran_bytes);
    if (totalBytes > MAX_ZIP_BYTES) {
      throw new ReviewKpError(413, 'ZIP_LIMIT', 'Total proposal melebihi 100 MB.');
    }
    const student = await prisma.pengajuan.findUnique({ where: { id },
      select: { mahasiswa: { select: { nim: true } } } });
    const safeNim = student.mahasiswa.nim.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);
    let bytes;
    try { bytes = await readPrivateDocument(proposal.dokumen.storage_key); }
    catch (error) {
      if (error?.code === 'DOCUMENT_NOT_FOUND') {
        throw new ReviewKpError(404, error.code, error.message);
      }
      throw error;
    }
    actualBytes += bytes.length;
    if (actualBytes > MAX_ZIP_BYTES) {
      throw new ReviewKpError(413, 'ZIP_LIMIT', 'Total proposal melebihi 100 MB.');
    }
    entries.push({ applicationId: id, proposalId: proposal.id,
      name: `Proposal_${stage}_${safeNim}_${id}_V${proposal.nomor_versi}.pdf`, bytes });
  }
  for (const entry of entries) {
    await reviewerAssignment(prisma, userId, entry.applicationId, stage);
    if ((await currentProposal(prisma, entry.applicationId, stage)).id !== entry.proposalId) {
      throw new ReviewKpError(409, 'STALE_PROPOSAL', 'Versi proposal berubah saat ZIP disiapkan.');
    }
  }
  return entries;
}
