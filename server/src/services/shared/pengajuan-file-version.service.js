import { createHash, randomUUID } from 'node:crypto';
import { removePrivateDocument, validatePdfDocument, writePrivateDocument } from '../data-diri.service.js';
import { REGULAR_UPLOAD_LIMIT, RegularApplicationError } from './pengajuan-reguler-rules.service.js';
import { assertPrivateStorage } from './proposal-storage.service.js';

export async function writeDocumentVersion(tx, application, requirement, documentId, { sourceId = null } = {}) {
  const where = { pengajuan_id: application.id, persyaratan_pengajuan_id: requirement.id };
  const current = await tx.dokumenPengajuan.findFirst({ where: { ...where, is_terkini: true },
    select: { id: true, nomor_versi: true, sumber_dokumen_pengajuan_id: true } });
  if (sourceId && current?.sumber_dokumen_pengajuan_id === sourceId) return { ...current, idempotent: true };

  const last = current ?? await tx.dokumenPengajuan.findFirst({ where,
    orderBy: { nomor_versi: 'desc' }, select: { nomor_versi: true } });
  const next = (last?.nomor_versi ?? 0) + 1;
  if (next > 32767) throw new RegularApplicationError(409, 'VERSION_LIMIT', 'Batas versi dokumen sudah tercapai.');
  if (current) {
    await tx.dokumenPengajuan.update({ where: { id: current.id }, data: { is_terkini: false } });
  }
  const result = await tx.dokumenPengajuan.create({ data: { ...where, dokumen_id: documentId, nomor_versi: next,
    ...(sourceId && { sumber_dokumen: 'GUNA_ULANG', sumber_dokumen_pengajuan_id: sourceId }) },
  select: { id: true, nomor_versi: true, is_terkini: true, status_pemeriksaan: true,
    sumber_dokumen_pengajuan_id: true } });
  // Make a concurrent submit retry with the new document set.
  await tx.pengajuan.update({ where: { id: application.id }, data: { updated_at: new Date() } });
  return result;
}

export async function withNewPdf(file, type, action, label = 'ISCP') {
  const name = await validatePdfDocument(file, type, REGULAR_UPLOAD_LIMIT);
  const storageKey = `pengajuan/${randomUUID()}.pdf`;
  await assertPrivateStorage();
  try {
    await writePrivateDocument(storageKey, file.buffer);
    return await action({ nama_file_asli: name, storage_key: storageKey, mime_type: 'application/pdf',
      ukuran_bytes: BigInt(file.buffer.length), checksum_sha256: createHash('sha256').update(file.buffer).digest('hex') });
  } catch (error) {
    try {
      await removePrivateDocument(storageKey, { strict: true });
    } catch {
      console.error(`Gagal membersihkan dokumen ${label} setelah transaksi dibatalkan.`);
    }
    throw error;
  }
}
