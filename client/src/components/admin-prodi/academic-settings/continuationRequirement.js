
const MAX_PROPOSAL_MB = 10;

export function isConfiguredProposal(document, code) {
  return Boolean(code && document?.kode_jenis === code && document.is_aktif &&
    document.kategori_dokumen === 'PENGAJUAN' &&
    document.format_diizinkan?.some((format) => format.toLowerCase() === 'pdf') &&
    Number.isInteger(document.maks_ukuran_mb) && document.maks_ukuran_mb >= 1 &&
    document.maks_ukuran_mb <= MAX_PROPOSAL_MB);
}

export function prepareContinuationRequirement(values, { stageId, proposalCode, documentCode, isEditing }) {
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
    jenis_pengajuan: 'REGULER',
    pilihan_topik: values.pilihan_topik,
    jenis_dokumen_id: Number(values.jenis_dokumen_id),
  };
}

