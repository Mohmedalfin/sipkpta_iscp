import { createHash, randomUUID } from 'node:crypto';
import { afterKpChange } from './realtime.service.js';
import {
  readPrivateDocument, removePrivateDocument, validatePdfDocument, writePrivateDocument,
} from './data-diri.service.js';
import { getBucketName, getSupabaseClient, isSupabaseStorageConfigured } from './storage.service.js';
import { ownStudent, serializable } from './pengajuan-kp.service.js';
import { lockKpApplication } from './kp-application-lock.service.js';
import { assertIscpPrerequisite, loadIscpContext } from './pengajuan-iscp-context.service.js';
import { ISCP_UPLOAD_LIMIT, IscpApplicationError, iscpProposalCode } from './pengajuan-iscp-rules.service.js';
import {
  assertIscpEditable, auditIscpRevision, createIscpTopicVersion, iscpMutationSelect, ownedIscp,
} from './pengajuan-iscp.service.js';

function allowsDocumentChange(row) {
  assertIscpEditable(row);
  if (row.status_pengajuan !== 'DRAFT' &&
      !(['DIAJUKAN', 'ACC'].includes(row.status_pengajuan) && row.status_pemeriksaan_berkas === 'BELUM_OK')) {
    throw new IscpApplicationError(409, 'APPLICATION_LOCKED', 'Dokumen pengajuan ISCP tidak dapat diubah.');
  }
}

function assertEditableDocument(row, requirement) {
  if (row.status_pengajuan === 'DRAFT') return;
  const current = row.dokumen_pengajuan.find((doc) => doc.persyaratan_pengajuan_id === requirement.id);
  if (current?.status_pemeriksaan === 'OK_LENGKAP' || row.status_pengajuan === 'ACC' && !current) {
    throw new IscpApplicationError(409, 'DOCUMENT_LOCKED', 'Dokumen yang sudah disetujui tetap berlaku.');
  }
}

async function documentContext(db, row, code) {
  const context = await loadIscpContext(db, row.periode_akademik_id, row.pilihan_topik, { requireOpen: false });
  const requirement = context.requirements.find((rule) => rule.jenis_dokumen.kode_jenis === code);
  if (!requirement) throw new IscpApplicationError(422, 'INVALID_DOCUMENT_TYPE', 'Jenis dokumen bukan persyaratan pengajuan ISCP.');
  return requirement;
}

function assertSameDocumentPolicy(original, active) {
  const type = original.jenis_dokumen;
  const next = active.jenis_dokumen;
  if (original.id !== active.id || type.maks_ukuran_mb !== next.maks_ukuran_mb ||
      type.format_diizinkan.join('|') !== next.format_diizinkan.join('|')) {
    throw new IscpApplicationError(409, 'DOCUMENT_POLICY_CHANGED', 'Persyaratan dokumen sudah berubah.');
  }
}

async function writeDocumentVersion(tx, row, requirement, documentId, { sourceId = null } = {}) {
  const where = { pengajuan_id: row.id, persyaratan_pengajuan_id: requirement.id };
  const current = await tx.dokumenPengajuan.findFirst({ where: { ...where, is_terkini: true },
    select: { id: true, nomor_versi: true, sumber_dokumen_pengajuan_id: true } });
  if (sourceId && current?.sumber_dokumen_pengajuan_id === sourceId) return { ...current, idempotent: true };
  const next = (current?.nomor_versi ?? 0) + 1;
  if (next > 32767) throw new IscpApplicationError(409, 'VERSION_LIMIT', 'Batas versi dokumen sudah tercapai.');
  if (current) await tx.dokumenPengajuan.update({ where: { id: current.id }, data: { is_terkini: false } });
  const result = await tx.dokumenPengajuan.create({ data: {
    ...where, dokumen_id: documentId, nomor_versi: next,
    ...(sourceId ? { sumber_dokumen: 'GUNA_ULANG', sumber_dokumen_pengajuan_id: sourceId } : {}),
  }, select: { id: true, nomor_versi: true, is_terkini: true, status_pemeriksaan: true,
    sumber_dokumen_pengajuan_id: true } });
  // A serializable submit that waited for an upload must re-read the document set.
  await tx.pengajuan.update({ where: { id: row.id }, data: { updated_at: new Date() } });
  return result;
}

export async function assertIscpPrivateStorage() {
  if (!isSupabaseStorageConfigured()) return;
  const { data: bucket, error } = await getSupabaseClient().storage.getBucket(getBucketName());
  if (error || bucket?.public !== false) {
    throw new IscpApplicationError(503, 'PRIVATE_STORAGE_UNAVAILABLE', 'Penyimpanan dokumen privat tidak tersedia.');
  }
}

async function withNewPdf(file, type, action) {
  const name = await validatePdfDocument(file, type, ISCP_UPLOAD_LIMIT);
  const storageKey = 'pengajuan/' + randomUUID() + '.pdf';
  await assertIscpPrivateStorage();
  try {
    await writePrivateDocument(storageKey, file.buffer);
    return await action({ nama_file_asli: name, storage_key: storageKey, mime_type: 'application/pdf',
      ukuran_bytes: BigInt(file.buffer.length), checksum_sha256: createHash('sha256').update(file.buffer).digest('hex') });
  } catch (error) {
    try { await removePrivateDocument(storageKey, { strict: true }); }
    catch { console.error('Gagal membersihkan dokumen ISCP setelah transaksi dibatalkan.'); }
    throw error;
  }
}

export async function uploadIscpDocument(db, userId, id, code, file) {
  const initial = await ownedIscp(db, userId, id, iscpMutationSelect);
  allowsDocumentChange(initial);
  const requirement = await documentContext(db, initial, code);
  assertEditableDocument(initial, requirement);
  return withNewPdf(file, requirement.jenis_dokumen, (metadata) => serializable(db, async (tx) => {
    await lockKpApplication(tx, id);
    const row = await ownedIscp(tx, userId, id, iscpMutationSelect);
    allowsDocumentChange(row);
    const active = await documentContext(tx, row, code);
    assertEditableDocument(row, active);
    assertSameDocumentPolicy(requirement, active);
    const document = await tx.dokumen.create({ data: { ...metadata, diunggah_oleh_user_id: userId }, select: { id: true } });
    const link = await writeDocumentVersion(tx, row, active, document.id);
    if (row.status_pengajuan !== 'DRAFT') {
      await auditIscpRevision(tx, userId, id, 'BERKAS', undefined, { dokumen_pengajuan_id: link.id });
    }
    return link;
  }));
}

async function validReuseSource(db, row, sourceId) {
  const source = await db.dokumenPengajuan.findFirst({ where: {
    id: sourceId, pengajuan_id: row.pengajuan_prasyarat_id, is_terkini: true,
    status_pemeriksaan: { in: ['BELUM_DIPERIKSA', 'OK_LENGKAP'] },
    pengajuan: { status_pemeriksaan_berkas: 'OK_LENGKAP' },
  }, select: { dokumen_id: true, dokumen: { select: {
    storage_key: true, nama_file_asli: true, mime_type: true, checksum_sha256: true,
  } }, persyaratan_pengajuan: { select: { jenis_dokumen_id: true } } } });
  if (!source) throw new IscpApplicationError(404, 'DOCUMENT_SOURCE_NOT_FOUND', 'Dokumen sumber tidak tersedia.');
  return source;
}

function assertReuseAllowed(requirement) {
  if (!requirement.boleh_gunakan_dokumen_sebelumnya || requirement.jenis_dokumen.kode_jenis === iscpProposalCode()) {
    throw new IscpApplicationError(422, 'DOCUMENT_REUSE_NOT_ALLOWED', 'Persyaratan ISCP ini memerlukan dokumen baru.');
  }
}

export async function reuseIscpDocument(db, userId, id, code, sourceId) {
  const student = await ownStudent(db, userId);
  const initial = await ownedIscp(db, userId, id, iscpMutationSelect, student);
  allowsDocumentChange(initial);
  const requirement = await documentContext(db, initial, code);
  assertEditableDocument(initial, requirement);
  assertReuseAllowed(requirement);
  await assertIscpPrerequisite(db, userId, student.id, initial.pengajuan_prasyarat_id);
  const source = await validReuseSource(db, initial, sourceId);
  if (source.persyaratan_pengajuan.jenis_dokumen_id !== requirement.jenis_dokumen_id) {
    throw new IscpApplicationError(422, 'INCOMPATIBLE_DOCUMENT_SOURCE', 'Jenis dokumen sumber tidak sama.');
  }
  await assertIscpPrivateStorage();
  const bytes = await readPrivateDocument(source.dokumen.storage_key);
  const checksum = createHash('sha256').update(bytes).digest('hex');
  if (!source.dokumen.checksum_sha256 || checksum !== source.dokumen.checksum_sha256) {
    throw new IscpApplicationError(422, 'INVALID_DOCUMENT_SOURCE', 'Integritas file sumber tidak dapat diverifikasi.');
  }
  await validatePdfDocument({ originalname: source.dokumen.nama_file_asli, mimetype: source.dokumen.mime_type,
    buffer: bytes }, requirement.jenis_dokumen, ISCP_UPLOAD_LIMIT);
  return serializable(db, async (tx) => {
    await lockKpApplication(tx, id);
    const owner = await ownStudent(tx, userId);
    const row = await ownedIscp(tx, userId, id, iscpMutationSelect, owner);
    allowsDocumentChange(row);
    await assertIscpPrerequisite(tx, userId, owner.id, row.pengajuan_prasyarat_id);
    const current = await validReuseSource(tx, row, sourceId);
    const active = await documentContext(tx, row, code);
    assertEditableDocument(row, active);
    assertReuseAllowed(active);
    assertSameDocumentPolicy(requirement, active);
    if (current.dokumen_id !== source.dokumen_id || current.dokumen.checksum_sha256 !== checksum ||
        current.persyaratan_pengajuan.jenis_dokumen_id !== active.jenis_dokumen_id) {
      throw new IscpApplicationError(409, 'DOCUMENT_SOURCE_CHANGED', 'Dokumen sumber sudah berubah.');
    }
    const link = await writeDocumentVersion(tx, row, active, source.dokumen_id, { sourceId });
    if (!link.idempotent && row.status_pengajuan !== 'DRAFT') {
      await auditIscpRevision(tx, userId, id, 'BERKAS', undefined, { dokumen_pengajuan_id: link.id });
    }
    return link;
  });
}

export async function downloadIscpDocument(db, userId, id, documentId) {
  await ownedIscp(db, userId, id, { id: true });
  const link = await db.dokumenPengajuan.findFirst({ where: { id: documentId, pengajuan_id: id },
    select: { dokumen: { select: { storage_key: true, nama_file_asli: true, mime_type: true } } } });
  if (!link) throw new IscpApplicationError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
  await assertIscpPrivateStorage();
  return { data: await readPrivateDocument(link.dokumen.storage_key),
    name: link.dokumen.nama_file_asli, mime: link.dokumen.mime_type };
}

async function checkProposalRevision(db, row, input, requirement) {
  assertIscpEditable(row);
  if (!['DIAJUKAN', 'ACC'].includes(row.status_pengajuan)) {
    throw new IscpApplicationError(409, 'REVISION_NOT_ALLOWED', 'Proposal ISCP belum dapat direvisi.');
  }
  const proposal = row.dokumen_pengajuan.find((item) => item.persyaratan_pengajuan_id === requirement.id);
  if (input.expected_dokumen_pengajuan_id !== proposal?.id || input.expected_versi_topik_id !== row.versi_topik.id) {
    throw new IscpApplicationError(409, 'STALE_PROPOSAL', 'Versi proposal atau topik telah berubah.');
  }
  const reviewers = await db.penugasanDosen.findMany({ where: { pengajuan_id: row.id,
    jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF' }, select: {
    review_proposal: { select: { riwayat_review: {
      where: { dokumen_pengajuan_id: proposal.id, versi_topik_id: row.versi_topik.id },
      orderBy: { putaran_ke: 'desc' }, take: 1, select: { hasil_review: true },
    } } },
  } });
  if (!reviewers.some((item) => item.review_proposal?.riwayat_review[0]?.hasil_review === 'TIDAK_LAYAK')) {
    throw new IscpApplicationError(409, 'REVISION_NOT_ALLOWED', 'Belum ada hasil TIDAK_LAYAK pada versi terkini.');
  }
}

export async function reviseIscpProposal(db, userId, id, input, file) {
  const initial = await ownedIscp(db, userId, id, iscpMutationSelect);
  const requirement = await documentContext(db, initial, iscpProposalCode());
  await checkProposalRevision(db, initial, input, requirement);
  return afterKpChange(db, 'pengajuan.review.updated', () => withNewPdf(file, requirement.jenis_dokumen, (metadata) => serializable(db, async (tx) => {
    await lockKpApplication(tx, id);
    const row = await ownedIscp(tx, userId, id, iscpMutationSelect);
    const active = await documentContext(tx, row, iscpProposalCode());
    await checkProposalRevision(tx, row, input, active);
    assertSameDocumentPolicy(requirement, active);
    const document = await tx.dokumen.create({ data: { ...metadata, diunggah_oleh_user_id: userId }, select: { id: true } });
    const link = await writeDocumentVersion(tx, row, active, document.id);
    let topicVersion = row.versi_topik.id;
    if (Object.keys(input.topic).length) {
      const version = await createIscpTopicVersion(tx, row.topik_penelitian_id, input.topic, row.versi_topik);
      topicVersion = version.id;
      await tx.pengajuan.update({ where: { id }, data: { versi_topik_id: topicVersion } });
    }
    await auditIscpRevision(tx, userId, id, 'PROPOSAL',
      { dokumen_pengajuan_id: input.expected_dokumen_pengajuan_id, versi_topik_id: input.expected_versi_topik_id },
      { dokumen_pengajuan_id: link.id, versi_topik_id: topicVersion, catatan: input.catatan ?? null });
    if (row.status_pemeriksaan_berkas === 'BELUM_OK' && row.dokumen_pengajuan.some((doc) =>
      doc.id === input.expected_dokumen_pengajuan_id && ['BELUM_OK', 'DITOLAK'].includes(doc.status_pemeriksaan))) {
      await auditIscpRevision(tx, userId, id, 'BERKAS', undefined, { dokumen_pengajuan_id: link.id });
    }
    return { ...link, versi_topik_id: topicVersion };
  })), [id]);
}
