const optionalNumber = (value) =>
  value === '' || value === null || value === undefined ? null : Number(value);

function serializeDraftFields(formData) {
  return {
    judul_penelitian: formData.judul_penelitian?.trim(),
    objek_penelitian: formData.objek_penelitian?.trim() || null,
    lokasi_penelitian: formData.lokasi_penelitian?.trim() || null,
    ipk_saat_pengajuan: optionalNumber(formData.ipk_saat_pengajuan),
    jumlah_sks_saat_pengajuan: optionalNumber(formData.jumlah_sks_saat_pengajuan),
    memiliki_nilai_de: formData.memiliki_nilai_de,
    daftar_mk_nilai_de: formData.memiliki_nilai_de
      ? formData.daftar_mk_nilai_de?.trim() || null
      : null,
  };
}

/**
 * Membentuk payload pembuatan draf pengajuan ISCP baru
 */
export function buildIscpDraftPayload(formData, { pilihanTopik, periodeAkademikId, pengajuanPrasyaratId } = {}) {
  const payload = {
    ...serializeDraftFields(formData),
    periode_akademik_id: Number(periodeAkademikId),
    pilihan_topik: pilihanTopik,
    pengajuan_prasyarat_id: pengajuanPrasyaratId ? Number(pengajuanPrasyaratId) : undefined,
    judul_penelitian: formData.judul_penelitian?.trim() || '',
  };

  if (pilihanTopik === 'BARU' || formData.tema_penelitian_id) {
    payload.tema_penelitian_id = Number(formData.tema_penelitian_id);
  }

  return payload;
}

/**
 * Membentuk payload pembaruan draf ISCP yang sudah tersimpan
 */
export function buildIscpUpdatePayload(formData, pilihanTopik) {
  const payload = serializeDraftFields(formData);

  if (pilihanTopik === 'BARU' && formData.tema_penelitian_id) {
    payload.tema_penelitian_id = Number(formData.tema_penelitian_id);
  }

  return payload;
}

/**
 * Validasi numerik IPK dan SKS
 */
export function validateIscpDraftNumbers(formData) {
  const errors = {};
  const ipk = optionalNumber(formData.ipk_saat_pengajuan);
  const sks = optionalNumber(formData.jumlah_sks_saat_pengajuan);

  if (ipk !== null && (!Number.isFinite(ipk) || ipk < 0 || ipk > 4)) {
    errors.ipk_saat_pengajuan = 'IPK harus berupa angka antara 0 dan 4.';
  }
  if (sks !== null && (!Number.isInteger(sks) || sks < 0 || sks > 32767)) {
    errors.jumlah_sks_saat_pengajuan = 'Jumlah SKS harus berupa bilangan bulat yang valid.';
  }
  return errors;
}

/**
 * Memilih pengajuan ISCP aktif dan daftar riwayat
 */
export function selectIscpApplication(applications, periodId, historyId = null) {
  if (!Array.isArray(applications)) {
    return { current: null, selected: null, history: [] };
  }
  const current = applications.find((item) => item.periode_akademik?.id === periodId || item.periode_akademik_id === periodId) || null;
  const selected = applications.find((item) => item.id === historyId) || current ||
    (periodId === null ? applications[0] || null : null);
  return { current, selected, history: applications.filter((item) => item.id !== current?.id) };
}

export function selectIscpPeriod(periods = []) {
  return periods.find((period) => period.is_open && period.pengajuan_id) ??
    periods.find((period) => period.can_create) ??
    periods.find((period) => period.is_open) ??
    periods[0] ?? null;
}

/**
 * Mengecek apakah pelacakan tracking ISCP aman untuk di-refresh otomatis
 */
export function canRefreshIscpTracking(application) {
  return Boolean(
    application &&
      application.status_pengajuan !== 'DRAFT' &&
      application.status_pemeriksaan_berkas !== 'BELUM_OK' &&
      application.status_pemeriksaan_akademik !== 'BELUM_OK'
  );
}

export function selectApplicationPath(eligibility, period, useServerPaths = false) {
  const canContinue = Boolean(eligibility?.prefill_lanjut);
  if (!useServerPaths) return canContinue ? 'LANJUT' : 'BARU';
  return canContinue && period?.can_create_jalur?.LANJUT ? 'LANJUT' : 'BARU';
}

export function shouldReadCurrentProposalReviews(application) {
  const finalization = application?.finalisasi;
  return application?.status_pengajuan === 'DIAJUKAN' && Boolean(finalization?.proposal_terkini?.id) &&
    finalization.jumlah_layak_versi_terkini < finalization.jumlah_reviewer_aktif;
}

export function hasCurrentProposalRejection(application, history) {
  const proposal = application?.finalisasi?.proposal_terkini;
  if (!proposal?.id || !proposal.versi_topik_id || application.status_pengajuan !== 'DIAJUKAN') return false;

  return Boolean(history?.penugasan_dosen?.some((assignment) =>
    assignment.jenis_penugasan === 'REVIEWER' && assignment.status_penugasan === 'AKTIF' &&
    assignment.review_proposal?.riwayat_review?.find((review) =>
      review.dokumen_pengajuan_id === proposal.id &&
      review.versi_topik_id === proposal.versi_topik_id,
    )?.hasil_review === 'TIDAK_LAYAK',
  ));
}

export function canEditApplicationDraft({ application, period, hasPrerequisite, path }) {
  if (!hasPrerequisite || !(period?.is_open ?? period?.can_create)) return false;
  if (application) return application.status_pengajuan === 'DRAFT';
  return period.can_create_jalur?.[path] === true;
}
