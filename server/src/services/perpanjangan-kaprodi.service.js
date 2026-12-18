import { requireSupervisorCandidate, resolveFinalisasiKpProdi } from './finalisasi-kp.service.js';
import { createNotifikasi } from './notifikasi.service.js';
import { serializable } from './pengajuan-kp.service.js';
import { lockApplication, lockStudentApplications } from './pengajuan-lock.service.js';
import { activeReviewerResults, HASIL_REVIEW } from './review-proposal.service.js';
import { reviewProposalIds } from './reviewer-stage.service.js';
import { lockLecturerAssignment } from './semester-quota.service.js';
import { EXTENSION_APPLICATION, EXTENSION_STAGES, findHistoricalProposal } from './shared/perpanjangan-rules.service.js';
import {
  ExtensionApplicationError, extensionRequirementsForApplication, validateExtensionForDecision,
} from './perpanjangan-mahasiswa.service.js';
import { readExtensionPrivateFile, readExtensionReviewSheet } from './perpanjangan-dokumen.service.js';

const fail = (status, code, message) => { throw new ExtensionApplicationError(status, code, message); };
const activeSupervisor = { jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF' };
const periodSelect = { id: true, tahun_ajaran: true, semester: true, status_periode: true };
const fileSelect = { nama_file_asli: true, mime_type: true, storage_key: true };
export const summarySelect = { id: true, jenis_pengajuan: true, pilihan_topik: true, status_pengajuan: true,
  status_pemeriksaan_berkas: true, status_pengerjaan: true, diajukan_at: true, updated_at: true,
  periode_akademik_id: true, tahap_akademik_id: true, pengajuan_sebelumnya_id: true, pengajuan_prasyarat_id: true,
  tahap_akademik: { select: { kode_tahap: true, is_aktif: true } }, periode_akademik: { select: periodSelect },
  mahasiswa: { select: { nim: true, nama_lengkap: true } }, versi_topik: { select: { id: true, judul_penelitian: true } } };
const currentDocumentSelect = { id: true, persyaratan_pengajuan_id: true, nomor_versi: true, status_pemeriksaan: true,
  catatan_pemeriksaan: true, diperiksa_at: true, dokumen: { select: { nama_file_asli: true, mime_type: true } } };
export const fullSelect = { ...summarySelect, mahasiswa_id: true, topik_penelitian_id: true, versi_topik_id: true,
  mahasiswa: { select: { ...summarySelect.mahasiswa.select, user_id: true } },
  dokumen_pengajuan: { where: { is_terkini: true }, select: currentDocumentSelect, orderBy: { id: 'asc' } },
  diperiksa_berkas_at: true, catatan_pemeriksaan_berkas: true,
  diputuskan_at: true, catatan_keputusan: true };

export function kaprodiScope(prodiId) {
  return { jenis_pengajuan: EXTENSION_APPLICATION, mahasiswa: { program_studi_id: prodiId },
    tahap_akademik: { kode_tahap: { in: EXTENSION_STAGES } },
    status_pengajuan: { in: ['DIAJUKAN', 'ACC', 'TIDAK_ACC'] }, diajukan_at: { not: null } };
}

async function scopedExtension(db, id, prodiId, select = fullSelect) {
  const row = await db.pengajuan.findFirst({ where: { id, ...kaprodiScope(prodiId) }, select });
  if (!row) fail(404, 'APPLICATION_NOT_FOUND', 'Pengajuan perpanjangan tidak ditemukan.');
  return row;
}

export const present = (row) => ({ ...row, reviewRequired: row.pilihan_topik === 'BARU' });

const detailSelect = { ...fullSelect,
  versi_topik: { select: { id: true, judul_penelitian: true, objek_penelitian: true } },
  sebelumnya: { select: { versi_topik: { select: { judul_penelitian: true, objek_penelitian: true } } } } };

export async function getKaprodiExtension(db, userId, id) {
  const prodiId = await resolveFinalisasiKpProdi(db, userId);
  const { mahasiswa, ...row } = await scopedExtension(db, id, prodiId, detailSelect);
  const [requirements, previousProposal, assignments, history] = await Promise.all([
    extensionRequirementsForApplication(db, row), findHistoricalProposal(db, row),
    db.penugasanDosen.findMany({ where: { pengajuan_id: { in: [row.id, row.pengajuan_sebelumnya_id].filter(Number.isInteger) },
      OR: [{ pengajuan_id: row.id, jenis_penugasan: { in: ['PEMBIMBING', 'REVIEWER'] } },
        { pengajuan_id: row.pengajuan_sebelumnya_id ?? 0, jenis_penugasan: 'PEMBIMBING',
          pengajuan: { mahasiswa_id: row.mahasiswa_id, tahap_akademik_id: row.tahap_akademik_id } }] },
    orderBy: { id: 'desc' }, select: { id: true, pengajuan_id: true, status_penugasan: true, jenis_penugasan: true,
      asal_penugasan_id: true, dosen: { select: { id: true, nama_lengkap: true } }, review_proposal: { select: {
        riwayat_review: { select: { id: true, dokumen_pengajuan_id: true, versi_topik_id: true, hasil_review: true,
          catatan_reviewer: true, lembar_review_dokumen_id: true, reviewed_at: true }, orderBy: { putaran_ke: 'desc' } },
      } } } }),
    db.riwayatStatusPengajuan.findMany({ where: { pengajuan_id: id }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      select: { id: true, jenis_status: true, status_sebelum: true, status_sesudah: true, catatan: true, created_at: true } }),
  ]);
  return present({ ...row, mahasiswa: { nim: mahasiswa.nim, nama_lengkap: mahasiswa.nama_lengkap },
    requirements: requirements ?? [], previousProposal,
    penugasan_dosen: assignments.map(({ review_proposal: review, ...assignment }) => ({ ...assignment,
      riwayat_review: review?.riwayat_review.map((item) => ({ ...item, id: item.id.toString() })) ?? [] })),
    riwayat_status: history.map((item) => ({ ...item, id: item.id.toString() })) });
}

export async function downloadKaprodiExtensionDocument(db, userId, id, documentId) {
  const row = await scopedExtension(db, id, await resolveFinalisasiKpProdi(db, userId));
  const direct = await db.dokumenPengajuan.findFirst({ where: { id: documentId, pengajuan_id: row.id },
    select: { dokumen: { select: fileSelect } } });
  if (direct) return readExtensionPrivateFile(direct.dokumen);
  const historical = await findHistoricalProposal(db, row, fileSelect);
  if (historical?.id !== documentId) fail(404, 'DOCUMENT_NOT_FOUND', 'Berkas perpanjangan tidak ditemukan.');
  return readExtensionPrivateFile(historical.dokumen);
}

export async function downloadKaprodiExtensionSheet(db, userId, id, sheetId) {
  await scopedExtension(db, id, await resolveFinalisasiKpProdi(db, userId), { id: true });
  return readExtensionReviewSheet(db, id, sheetId);
}

function recordStatus(db, id, kind, previous, next, userId, note, now) {
  return db.riwayatStatusPengajuan.create({ data: { pengajuan_id: id, jenis_status: kind,
    status_sebelum: previous, status_sesudah: next, diubah_oleh_user_id: userId, catatan: note, created_at: now } });
}

function buildFileState(documents, requirements) {
  const relevant = new Set(requirements.map(({ id }) => id));
  const files = documents.filter((doc) => relevant.has(doc.persyaratan_pengajuan_id));
  const presentIds = new Set(files.map((doc) => doc.persyaratan_pengajuan_id));
  if (files.some((doc) => ['BELUM_OK', 'DITOLAK'].includes(doc.status_pemeriksaan))) return 'BELUM_OK';
  return requirements.every((rule) => !rule.is_wajib || presentIds.has(rule.id)) &&
    files.every((doc) => doc.status_pemeriksaan === 'OK_LENGKAP') ? 'OK_LENGKAP' : 'BELUM_DIPERIKSA';
}

function assertPending(row) {
  if (row.status_pengajuan !== 'DIAJUKAN' || row.status_pengerjaan) {
    fail(409, 'APPLICATION_LOCKED', 'Pengajuan perpanjangan sudah dikunci.');
  }
}

export function examineExtensionDocument(db, userId, id, documentId, input) {
  return serializable(db, async (tx) => {
    const prodiId = await resolveFinalisasiKpProdi(tx, userId);
    await scopedExtension(tx, id, prodiId, { id: true });
    await lockApplication(tx, id);
    const row = await scopedExtension(tx, id, prodiId);
    assertPending(row);
    const requirements = await extensionRequirementsForApplication(tx, row);
    if (!requirements) fail(409, 'REQUIREMENTS_NOT_CONFIGURED', 'Persyaratan perpanjangan belum siap.');
    const document = row.dokumen_pengajuan.find((doc) => doc.id === documentId);
    if (!document || !requirements.some((rule) => rule.id === document.persyaratan_pengajuan_id)) {
      fail(404, 'DOCUMENT_NOT_FOUND', 'Versi terkini berkas perpanjangan tidak ditemukan.');
    }
    if (document.status_pemeriksaan === input.status && document.catatan_pemeriksaan === input.note) {
      return { id, documentId, status_pemeriksaan_berkas: row.status_pemeriksaan_berkas, idempotent: true };
    }
    const now = new Date();
    const updated = row.dokumen_pengajuan.map((doc) => doc.id === documentId ? { ...doc, status_pemeriksaan: input.status } : doc);
    const overall = buildFileState(updated, requirements);
    await tx.dokumenPengajuan.update({ where: { id: documentId }, data: {
      status_pemeriksaan: input.status, catatan_pemeriksaan: input.note, diperiksa_oleh_user_id: userId, diperiksa_at: now } });
    await tx.pengajuan.update({ where: { id }, data: { status_pemeriksaan_berkas: overall,
      catatan_pemeriksaan_berkas: overall === 'BELUM_OK' ? input.note ?? row.catatan_pemeriksaan_berkas : null,
      ...(overall !== row.status_pemeriksaan_berkas || input.status === 'BELUM_OK'
        ? { diperiksa_berkas_oleh_user_id: userId, diperiksa_berkas_at: now } : {}) } });
    await tx.auditLog.create({ data: { aktor_user_id: userId, aksi: 'PERPANJANGAN_PEMERIKSAAN_BERKAS',
      entitas: 'DokumenPengajuan', entitas_id: BigInt(documentId), keterangan: input.note,
      data_sebelum: { status: document.status_pemeriksaan, catatan: document.catatan_pemeriksaan },
      data_sesudah: { status: input.status, catatan: input.note } } });
    if (overall !== row.status_pemeriksaan_berkas) {
      await recordStatus(tx, id, 'BERKAS', row.status_pemeriksaan_berkas, overall, userId, input.note, now);
    }
    if (input.status === 'BELUM_OK') await createNotifikasi(tx, { kategori: 'PERPANJANGAN_BERKAS',
      judul: 'Perbaikan berkas perpanjangan', pesan: 'Kaprodi meminta perbaikan berkas pengajuan perpanjangan.',
      route: '/mahasiswa/dashboard', actorUserId: userId, recipientIds: [row.mahasiswa.user_id] });
    return { id, documentId, status_pemeriksaan_berkas: overall, idempotent: false };
  });
}

async function assertDecisionFiles(tx, row, now) {
  const { requirements } = await validateExtensionForDecision(tx, row, now);
  if (row.periode_akademik.status_periode !== 'AKTIF') {
    fail(409, 'TARGET_PERIOD_INACTIVE', 'Periode tujuan perpanjangan belum aktif.');
  }
  if (row.status_pemeriksaan_berkas !== 'OK_LENGKAP' || buildFileState(row.dokumen_pengajuan, requirements) !== 'OK_LENGKAP') {
    fail(409, 'DOCUMENTS_NOT_APPROVED', 'Seluruh berkas terkini harus diperiksa dan dinyatakan lengkap.');
  }
  if (row.pilihan_topik !== 'BARU') return;
  const [proposalId] = await reviewProposalIds(tx, [row.id], row.tahap_akademik.kode_tahap);
  if (!proposalId || !row.versi_topik_id) fail(409, 'PROPOSAL_UNAVAILABLE', 'Proposal baru terkini tidak tersedia.');
  const results = await activeReviewerResults(tx, row.id, proposalId, row.versi_topik_id);
  if (!results.length || results.some((result) => result !== HASIL_REVIEW.LAYAK)) {
    fail(409, 'REVIEW_NOT_COMPLETE', 'Semua Reviewer aktif harus menyatakan LAYAK pada proposal dan topik terkini.');
  }
}

/** Alasan keputusan ACC belum dapat diberikan, atau null bila seluruh syarat server terpenuhi. */
export async function decisionBlocker(db, row, now) {
  try {
    await assertDecisionFiles(db, row, now);
    return null;
  } catch (error) {
    if (error instanceof ExtensionApplicationError) return { code: error.code, message: error.message };
    throw error;
  }
}

async function activateExtension(tx, row, userId, prodiId, now) {
  const source = await tx.pengajuan.findFirst({ where: { id: row.pengajuan_sebelumnya_id ?? 0,
    mahasiswa_id: row.mahasiswa_id, tahap_akademik_id: row.tahap_akademik_id, status_pengajuan: 'ACC',
    penyelesaian_tahap: null }, select: { id: true, status_pengerjaan: true,
    penugasan_dosen: { where: activeSupervisor, take: 2, select: { id: true, dosen_id: true } } } });
  if (!source || ['SELESAI', 'DITUTUP'].includes(source.status_pengerjaan) || source.penugasan_dosen.length !== 1) {
    fail(409, 'SUPERVISOR_NOT_AVAILABLE', 'Pembimbing aktif dari pengajuan asal belum tersedia.');
  }
  const [previous] = source.penugasan_dosen;
  await lockLecturerAssignment(tx, 'PEMBIMBING', previous.dosen_id);
  try { await requireSupervisorCandidate(tx, previous.dosen_id, prodiId); }
  catch (error) {
    if (error.code === 'INVALID_SUPERVISOR') fail(409, 'SUPERVISOR_NOT_AVAILABLE', 'Pembimbing asal perlu diganti sebelum ACC.');
    throw error;
  }
  const existing = await tx.penugasanDosen.findFirst({ where: { pengajuan_id: row.id, ...activeSupervisor }, select: { id: true } });
  if (existing) fail(409, 'SUPERVISOR_ALREADY_ASSIGNED', 'Pengajuan perpanjangan sudah memiliki Pembimbing.');
  const inherited = await tx.penugasanDosen.create({ data: { pengajuan_id: row.id, dosen_id: previous.dosen_id,
    ...activeSupervisor, sumber_penugasan: 'WARISAN', asal_penugasan_id: previous.id, mulai_at: now },
  select: { id: true, dosen_id: true, asal_penugasan_id: true } });
  await tx.penugasanDosen.update({ where: { id: previous.id }, data: {
    status_penugasan: 'NONAKTIF', berakhir_at: now, alasan_perubahan: 'Diteruskan ke periode perpanjangan.' } });
  await tx.pengajuan.update({ where: { id: source.id }, data: { status_pengerjaan: 'DITUTUP' } });
  await recordStatus(tx, source.id, 'PENGERJAAN', source.status_pengerjaan, 'DITUTUP', userId,
    'Konteks pengerjaan diteruskan ke periode perpanjangan.', now);
  return inherited;
}

async function decideInTransaction(tx, userId, id, input) {
  const prodiId = await resolveFinalisasiKpProdi(tx, userId);
  const initial = await scopedExtension(tx, id, prodiId, { mahasiswa_id: true, pengajuan_sebelumnya_id: true });
  await lockStudentApplications(tx, initial.mahasiswa_id);
  const ids = new Set([id, ...(initial.pengajuan_sebelumnya_id && input.decision === 'ACC' ? [initial.pengajuan_sebelumnya_id] : [])]);
  for (const lockId of [...ids].sort((a, b) => a - b)) await lockApplication(tx, lockId);
  const row = await scopedExtension(tx, id, prodiId);
  if (row.status_pengajuan === input.decision && row.diputuskan_at) {
    const pembimbing = input.decision === 'ACC' ? await tx.penugasanDosen.findFirst({ where: { pengajuan_id: id, ...activeSupervisor },
      select: { id: true, dosen_id: true, asal_penugasan_id: true } }) : null;
    return { id, status_pengajuan: row.status_pengajuan, status_pengerjaan: row.status_pengerjaan,
      diputuskan_at: row.diputuskan_at, pembimbing, idempotent: true };
  }
  assertPending(row);
  if (row.pengajuan_sebelumnya_id !== initial.pengajuan_sebelumnya_id) {
    fail(409, 'APPLICATION_CONTEXT_CHANGED', 'Pengajuan asal sudah berubah.');
  }
  const now = new Date();
  let pembimbing = null;
  if (input.decision === 'ACC') {
    await assertDecisionFiles(tx, row, now);
    pembimbing = await activateExtension(tx, row, userId, prodiId, now);
  }
  await tx.pengajuan.update({ where: { id }, data: { status_pengajuan: input.decision,
    diputuskan_at: now, diputuskan_oleh_user_id: userId, catatan_keputusan: input.note } });
  await recordStatus(tx, id, 'PENGAJUAN', 'DIAJUKAN', input.decision, userId, input.note, now);
  await tx.auditLog.create({ data: { aktor_user_id: userId, aksi: 'PERPANJANGAN_KEPUTUSAN',
    entitas: 'Pengajuan', entitas_id: BigInt(id), keterangan: input.note,
    data_sebelum: { status_pengajuan: row.status_pengajuan },
    data_sesudah: { status_pengajuan: input.decision, pengajuan_sebelumnya_id: row.pengajuan_sebelumnya_id,
      penugasan_pembimbing_id: pembimbing?.id ?? null } } });
  await createNotifikasi(tx, { kategori: 'PERPANJANGAN_KEPUTUSAN', judul: 'Keputusan perpanjangan',
    pesan: input.decision === 'ACC' ? 'Pengajuan perpanjangan Anda disetujui.' : 'Pengajuan perpanjangan Anda tidak disetujui.',
    route: '/mahasiswa/dashboard', actorUserId: userId, recipientIds: [row.mahasiswa.user_id] });
  return { id, status_pengajuan: input.decision, status_pengerjaan: row.status_pengerjaan,
    diputuskan_at: now, pembimbing, ...(pembimbing && { bimbingan_tervalidasi: 0 }), idempotent: false };
}

export function decideExtension(db, userId, id, input) {
  return serializable(db, (tx) => decideInTransaction(tx, userId, id, input));
}

/** ACC beberapa perpanjangan dalam satu transaksi: satu gagal, seluruh batch dibatalkan. */
export function approveExtensionsBulk(db, userId, ids) {
  return serializable(db, async (tx) => {
    const items = [];
    for (const id of [...new Set(ids)].sort((a, b) => a - b)) {
      try {
        items.push(await decideInTransaction(tx, userId, id, { decision: 'ACC', note: null }));
      } catch (error) {
        if (error instanceof ExtensionApplicationError) error.details = [{ pengajuan_id: id }];
        throw error;
      }
    }
    return { total: items.length, items };
  });
}
