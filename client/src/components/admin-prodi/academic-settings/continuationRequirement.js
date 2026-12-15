
const MAX_PROPOSAL_MB = 10;

export const EXTENSION_APPLICATION = 'PERPANJANGAN';
export const EXTENSION_STAGE_CODES = Object.freeze(['KP', 'ISCP', 'TA']);
const STAGE_PROPOSAL_CODES = { KP: 'PROPOSAL_KP', ISCP: 'PROPOSAL_ISCP' };

export function proposalCodeFor(stageCode, stage) {
  return stageCode === 'TA' ? stage?.kode_proposal : STAGE_PROPOSAL_CODES[stageCode];
}

// Dokumen perpanjangan harus menerima PDF dan berbatas unggah minimal 1 MB (aturan server).
export function isExtensionDocument(document) {
  return Boolean(document?.format_diizinkan?.some((format) => format.toLowerCase() === 'pdf') &&
    Number.isInteger(document.maks_ukuran_mb) && document.maks_ukuran_mb >= 1);
}

// Proposal tahap lain tidak boleh menjadi persyaratan perpanjangan tahap ini (aturan server).
export function isOtherStageProposal(document, stages, ownProposalCode) {
  return document.kode_jenis !== ownProposalCode &&
    stages.some((stage) => proposalCodeFor(stage.kode_tahap, stage) === document.kode_jenis);
}

/**
 * Ringkasan kesiapan satu jalur perpanjangan. Indikatif: server tetap menjadi penentu akhir.
 * rows: persyaratan PERPANJANGAN aktif pada periode aktif untuk satu tahap.
 */
export function extensionLaneReadiness({ rows, choice, proposalCode, limit, hasActivePeriod }) {
  const available = rows.filter((row) => row.pilihan_topik === choice && row.is_aktif !== false &&
    row.jenis_dokumen?.is_aktif && row.jenis_dokumen.kategori_dokumen === 'PENGAJUAN');
  const checks = [
    { ok: hasActivePeriod, label: 'Periode akademik aktif tersedia' },
    { ok: Number.isInteger(limit) && limit > 0, label: 'Batas perpanjangan ditetapkan (lebih dari 0)' },
    { ok: available.length > 0, label: `Dokumen persyaratan terkonfigurasi (${available.length})` },
  ];
  if (choice === 'BARU') {
    checks.push({
      ok: available.some((row) => row.jenis_dokumen.kode_jenis === proposalCode && row.is_wajib),
      label: `Proposal ${proposalCode ?? ''} (PDF, wajib) aktif`.replace('  ', ' '),
    });
  }
  return { ready: checks.every((check) => check.ok), checks };
}

export function isConfiguredProposal(document, code) {
  return Boolean(code && document?.kode_jenis === code && document.is_aktif &&
    document.kategori_dokumen === 'PENGAJUAN' &&
    document.format_diizinkan?.some((format) => format.toLowerCase() === 'pdf') &&
    Number.isInteger(document.maks_ukuran_mb) && document.maks_ukuran_mb >= 1 &&
    document.maks_ukuran_mb <= MAX_PROPOSAL_MB);
}

export function prepareContinuationRequirement(values, {
  stageId, proposalCode, documentCode, isEditing, jenisPengajuan = 'REGULER',
}) {
  const isProposal = Boolean(proposalCode && documentCode === proposalCode);
  const payload = {
    is_wajib: isProposal || Boolean(values.is_wajib),
    boleh_gunakan_dokumen_sebelumnya: !isProposal && Boolean(values.boleh_gunakan_dokumen_sebelumnya),
    is_aktif: isProposal || !isEditing || Boolean(values.is_aktif),
    petunjuk: values.petunjuk?.trim() || null,
    urutan_tampil: Number(values.urutan_tampil),
  };
  if (isEditing) return payload;
  return {
    ...payload,
    periode_akademik_id: Number(values.periode_akademik_id),
    tahap_akademik_id: stageId,
    jenis_pengajuan: jenisPengajuan,
    pilihan_topik: values.pilihan_topik,
    jenis_dokumen_id: Number(values.jenis_dokumen_id),
  };
}


// Kosong berarti belum ditetapkan (null); selain itu bilangan bulat 0-32767 sesuai server.
export function parseExtensionLimit(raw) {
  const text = String(raw ?? '').trim();
  if (text === '') return { valid: true, value: null };
  const value = Number(text);
  return Number.isInteger(value) && value >= 0 && value <= 32767 ? { valid: true, value } : { valid: false, value: null };
}
