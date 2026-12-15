import { createHash } from 'node:crypto';
import { ownStudent, serializable } from './pengajuan-kp.service.js';
import { lockApplication } from './pengajuan-lock.service.js';
import { readPrivateDocument, validatePdfDocument } from './data-diri.service.js';
import { activeReviewerResults, HASIL_REVIEW } from './review-proposal.service.js';
import { reviewProposalIds } from './reviewer-stage.service.js';
import { assertPrivateStorage } from './shared/proposal-storage.service.js';
import { REGULAR_UPLOAD_LIMIT } from './shared/pengajuan-reguler-rules.service.js';
import { EXTENSION_APPLICATION, extensionProposalCode, findHistoricalProposal } from './shared/perpanjangan-rules.service.js';
import { withNewPdf, writeDocumentVersion } from './shared/pengajuan-file-version.service.js';
import {
  ExtensionApplicationError, assertExtensionEditable, assertExtensionPeriodStarted, extensionIsCorrection,
  extensionRequirementsForApplication, ownedExtension, recordExtensionTopicChange,
} from './perpanjangan-mahasiswa.service.js';

const fail = (status, code, message) => { throw new ExtensionApplicationError(status, code, message); };
const privateFileSelect = { storage_key: true, nama_file_asli: true, mime_type: true };

async function getDocumentContext(db, studentId, id, requirementId) {
  const row = await ownedExtension(db, studentId, id);
  assertExtensionEditable(row);
  const rules = await extensionRequirementsForApplication(db, row);
  if (!rules) fail(409, 'REQUIREMENTS_NOT_CONFIGURED', 'Persyaratan perpanjangan belum siap.');
  const requirement = rules.find((rule) => rule.id === requirementId);
  if (!requirement) fail(422, 'INVALID_DOCUMENT_TYPE', 'Berkas ini di luar persyaratan perpanjangan.');
  if (extensionIsCorrection(row)) {
    const current = await db.dokumenPengajuan.findFirst({ where: { pengajuan_id: id, is_terkini: true,
      persyaratan_pengajuan_id: requirementId }, select: { status_pemeriksaan: true } });
    if (current?.status_pemeriksaan === 'OK_LENGKAP') {
      fail(409, 'DOCUMENT_LOCKED', 'Berkas yang sudah disetujui tetap berlaku.');
    }
  }
  const isProposal = requirement.jenis_dokumen.kode_jenis === extensionProposalCode(row.tahap_akademik.kode_tahap);
  return { row, requirement, isProposal };
}

async function assertNewProposal(db, row, checksum) {
  const prior = await db.dokumenPengajuan.findFirst({ where: {
    pengajuan: { mahasiswa_id: row.mahasiswa_id, tahap_akademik_id: row.tahap_akademik_id,
      status_pengajuan: 'ACC', jenis_pengajuan: { in: ['REGULER', EXTENSION_APPLICATION] } },
    persyaratan_pengajuan: { jenis_dokumen: { kode_jenis: extensionProposalCode(row.tahap_akademik.kode_tahap) } },
    dokumen: { checksum_sha256: checksum } }, select: { id: true } });
  if (prior) fail(422, 'HISTORICAL_PROPOSAL_REUSED', 'Unggah proposal baru yang sesuai dengan topik baru.');
}

export async function uploadExtensionDocument(prisma, userId, id, requirementId, file) {
  const student = await ownStudent(prisma, userId);
  const initial = await getDocumentContext(prisma, student.id, id, requirementId);
  return withNewPdf(file, initial.requirement.jenis_dokumen, (metadata) => serializable(prisma, async (tx) => {
    await lockApplication(tx, id);
    const context = await getDocumentContext(tx, student.id, id, requirementId);
    if (context.isProposal) {
      if (initial.row.versi_topik_id !== context.row.versi_topik_id) {
        fail(409, 'TOPIC_VERSION_CHANGED', 'Topik berubah selama unggahan. Unggah ulang proposal untuk topik terbaru.');
      }
      await assertNewProposal(tx, context.row, metadata.checksum_sha256);
    }
    const document = await tx.dokumen.create({ data: { ...metadata, diunggah_oleh_user_id: userId }, select: { id: true } });
    return writeDocumentVersion(tx, context.row, context.requirement, document.id);
  }), 'perpanjangan');
}

function assertReuseAllowed(context) {
  if (context.isProposal || !context.requirement.boleh_gunakan_dokumen_sebelumnya) {
    fail(422, 'DOCUMENT_REUSE_NOT_ALLOWED', 'Persyaratan ini memerlukan dokumen baru.');
  }
}

async function findReuseSource(db, context, sourceId) {
  const { row, requirement } = context;
  const source = await db.dokumenPengajuan.findFirst({ where: { id: sourceId, is_terkini: true,
    pengajuan_id: row.pengajuan_sebelumnya_id, status_pemeriksaan: { in: ['OK_LENGKAP', 'BELUM_DIPERIKSA'] },
    pengajuan: { mahasiswa_id: row.mahasiswa_id, tahap_akademik_id: row.tahap_akademik_id,
      status_pengajuan: 'ACC', status_pemeriksaan_berkas: 'OK_LENGKAP' },
    persyaratan_pengajuan: { jenis_dokumen_id: requirement.jenis_dokumen.id } },
  select: { dokumen_id: true, dokumen: { select: { ...privateFileSelect, checksum_sha256: true } } } });
  if (!source) fail(404, 'DOCUMENT_SOURCE_NOT_FOUND', 'Dokumen sumber yang sesuai tidak tersedia.');
  return source;
}

export async function reuseExtensionDocument(prisma, userId, id, requirementId, sourceId) {
  const student = await ownStudent(prisma, userId);
  const initial = await getDocumentContext(prisma, student.id, id, requirementId);
  assertReuseAllowed(initial);
  const source = await findReuseSource(prisma, initial, sourceId);
  await assertPrivateStorage();
  const bytes = await readPrivateDocument(source.dokumen.storage_key);
  const checksum = createHash('sha256').update(bytes).digest('hex');
  if (source.dokumen.checksum_sha256 !== checksum) {
    fail(422, 'INVALID_DOCUMENT_SOURCE', 'Integritas file sumber tidak dapat diverifikasi.');
  }
  await validatePdfDocument({ originalname: source.dokumen.nama_file_asli, mimetype: source.dokumen.mime_type,
    buffer: bytes }, initial.requirement.jenis_dokumen, REGULAR_UPLOAD_LIMIT);
  return serializable(prisma, async (tx) => {
    await lockApplication(tx, id);
    const context = await getDocumentContext(tx, student.id, id, requirementId);
    assertReuseAllowed(context);
    const current = await findReuseSource(tx, context, sourceId);
    if (current.dokumen_id !== source.dokumen_id || current.dokumen.checksum_sha256 !== checksum) {
      fail(409, 'DOCUMENT_SOURCE_CHANGED', 'Dokumen sumber sudah berubah.');
    }
    return writeDocumentVersion(tx, context.row, context.requirement, current.dokumen_id, { sourceId });
  });
}

export async function downloadExtensionDocument(prisma, userId, id, documentId) {
  const student = await ownStudent(prisma, userId);
  const row = await ownedExtension(prisma, student.id, id);
  let link = await prisma.dokumenPengajuan.findFirst({ where: { id: documentId, pengajuan_id: row.id },
    select: { dokumen: { select: privateFileSelect } } });
  if (!link && row.pilihan_topik === 'LANJUT') {
    const historical = await findHistoricalProposal(prisma, row, privateFileSelect);
    if (historical?.id === documentId) link = historical;
  }
  if (!link) fail(404, 'DOCUMENT_NOT_FOUND', 'Berkas perpanjangan tidak ditemukan.');
  return readExtensionPrivateFile(link.dokumen);
}

export async function readExtensionPrivateFile(file) {
  await assertPrivateStorage();
  return { name: file.nama_file_asli, mime: file.mime_type, bytes: await readPrivateDocument(file.storage_key) };
}

export async function readExtensionReviewSheet(db, id, sheetId) {
  const history = await db.riwayatReview.findFirst({ where: { lembar_review_dokumen_id: sheetId,
    review_proposal: { penugasan_dosen: { pengajuan_id: id, jenis_penugasan: 'REVIEWER' } } },
  select: { lembar_review: { select: privateFileSelect } } });
  if (!history?.lembar_review) fail(404, 'DOCUMENT_NOT_FOUND', 'Lembar review tidak ditemukan.');
  return readExtensionPrivateFile(history.lembar_review);
}

export async function downloadOwnExtensionSheet(db, userId, id, sheetId) {
  const student = await ownStudent(db, userId);
  await ownedExtension(db, student.id, id, { id: true });
  return readExtensionReviewSheet(db, id, sheetId);
}

async function getProposalRevisionContext(db, studentId, id, input) {
  const row = await ownedExtension(db, studentId, id);
  assertExtensionPeriodStarted(row);
  if (row.pilihan_topik !== 'BARU' || row.status_pengajuan !== 'DIAJUKAN' || row.status_pengerjaan) {
    fail(409, 'REVISION_NOT_ALLOWED', 'Revisi proposal perpanjangan belum tersedia.');
  }
  const [proposalId] = await reviewProposalIds(db, [id], row.tahap_akademik.kode_tahap);
  if (!proposalId || proposalId !== input.proposalId || row.versi_topik_id !== input.topicVersionId) {
    fail(409, 'STALE_PROPOSAL', 'Versi proposal atau topik sudah berubah.');
  }
  const results = await activeReviewerResults(db, id, proposalId, row.versi_topik_id);
  if (!results.includes(HASIL_REVIEW.TIDAK_LAYAK)) {
    fail(409, 'REVISION_NOT_ALLOWED', 'Proposal terkini belum diminta untuk direvisi.');
  }
  const rules = await extensionRequirementsForApplication(db, row);
  const code = extensionProposalCode(row.tahap_akademik.kode_tahap);
  const requirement = rules?.find((rule) => rule.jenis_dokumen.kode_jenis === code);
  if (!requirement) fail(409, 'REQUIREMENTS_NOT_CONFIGURED', 'Konfigurasi proposal terkini belum siap.');
  return { row, requirement };
}

export async function reviseExtensionProposal(prisma, userId, id, input, file) {
  const student = await ownStudent(prisma, userId);
  const initial = await getProposalRevisionContext(prisma, student.id, id, input);
  return withNewPdf(file, initial.requirement.jenis_dokumen, (metadata) => serializable(prisma, async (tx) => {
    await lockApplication(tx, id);
    const { row, requirement } = await getProposalRevisionContext(tx, student.id, id, input);
    await assertNewProposal(tx, row, metadata.checksum_sha256);
    const previous = await tx.dokumenPengajuan.findUniqueOrThrow({ where: { id: input.proposalId },
      select: { dokumen: { select: { checksum_sha256: true } } } });
    if (previous.dokumen.checksum_sha256 === metadata.checksum_sha256) {
      fail(422, 'PROPOSAL_UNCHANGED', 'Unggah proposal yang sudah diperbaiki.');
    }
    const topic = input.research ? await recordExtensionTopicChange(tx, row, input.research) : null;
    const document = await tx.dokumen.create({ data: { ...metadata, diunggah_oleh_user_id: userId }, select: { id: true } });
    const result = await writeDocumentVersion(tx, row, requirement, document.id);
    if (row.status_pemeriksaan_berkas === 'OK_LENGKAP') {
      await tx.pengajuan.update({ where: { id }, data: { status_pemeriksaan_berkas: 'BELUM_DIPERIKSA' } });
      await tx.riwayatStatusPengajuan.create({ data: { pengajuan_id: id, jenis_status: 'BERKAS',
        status_sebelum: 'OK_LENGKAP', status_sesudah: 'BELUM_DIPERIKSA', diubah_oleh_user_id: userId,
        catatan: 'Proposal revisi menunggu pemeriksaan Kaprodi.' } });
    }
    await tx.auditLog.create({ data: { aktor_user_id: userId, aksi: 'PERPANJANGAN_REVISI_PROPOSAL',
      entitas: 'DokumenPengajuan', entitas_id: BigInt(result.id), keterangan: input.note,
      data_sebelum: { dokumen_pengajuan_id: input.proposalId, versi_topik_id: input.topicVersionId },
      data_sesudah: { dokumen_pengajuan_id: result.id, versi_topik_id: topic?.versionId ?? input.topicVersionId } } });
    return { ...result, versi_topik_id: topic?.versionId ?? input.topicVersionId };
  }), 'revisi proposal perpanjangan');
}
