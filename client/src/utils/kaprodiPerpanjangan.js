export const FILE_STATUS_OPTIONS = Object.freeze([
  { value: '', label: 'Semua Status Berkas' },
  { value: 'BELUM_DIPERIKSA', label: 'Belum Diperiksa' },
  { value: 'BELUM_OK', label: 'Perlu Perbaikan' },
  { value: 'OK_LENGKAP', label: 'Berkas Lengkap' },
]);

export const TOPIC_OPTIONS = Object.freeze([
  { value: '', label: 'Semua Jalur' },
  { value: 'BARU', label: 'Topik Baru' },
  { value: 'LANJUT', label: 'Lanjut' },
]);

export const DECISION_STATUS_OPTIONS = Object.freeze([
  { value: '', label: 'Semua Status Keputusan' },
  { value: 'DIAJUKAN', label: 'Menunggu Keputusan' },
  { value: 'ACC', label: 'Disetujui' },
  { value: 'TIDAK_ACC', label: 'Tidak Disetujui' },
]);

export const SORT_OPTIONS = Object.freeze([
  { value: 'baru', label: 'Pengajuan Terbaru' },
  { value: 'lama', label: 'Pengajuan Terlama' },
]);

export const topicLabel = (topic) => (topic === 'BARU' ? 'Topik Baru' : 'Lanjut');

/** Status ringkas kolom "Status Review"; jalur LANJUT tidak melalui reviewer. */
export function reviewState(row) {
  if (!row.review) return { key: 'TANPA', label: 'Tanpa review' };
  if (!row.review.total) return { key: 'BELUM', label: 'Belum ditugaskan' };
  return row.review.layak === row.review.total
    ? { key: 'LAYAK', label: 'Layak' } : { key: 'DALAM', label: 'Dalam review' };
}

/** Syarat keputusan untuk panel modal, diturunkan dari detail yang sama dengan validasi server. */
export function decisionChecklist(detail, reviews) {
  const files = detail.dokumen_pengajuan ?? [];
  const complete = files.filter((file) => file.status_pemeriksaan === 'OK_LENGKAP').length;
  const items = [
    { ok: detail.periode_akademik?.status_periode === 'AKTIF', label: 'Periode tujuan aktif' },
    { ok: files.length > 0 && complete === files.length && detail.status_pemeriksaan_berkas === 'OK_LENGKAP',
      label: `Seluruh berkas lengkap (${complete}/${files.length})` },
  ];
  if (detail.reviewRequired) {
    items.push({ ok: reviews.total > 0 && reviews.layak === reviews.total,
      label: `Semua reviewer LAYAK (${reviews.layak}/${reviews.total})` });
  }
  return items;
}

/** Rekap hasil reviewer aktif pada proposal dan topik terkini. */
export function reviewRecap(detail) {
  const reviewers = (detail.penugasan_dosen ?? []).filter((item) =>
    item.jenis_penugasan === 'REVIEWER' && item.pengajuan_id === detail.id && item.status_penugasan === 'AKTIF');
  const rows = reviewers.map((reviewer) => {
    const latest = reviewer.riwayat_review.find((review) => review.versi_topik_id === detail.versi_topik?.id);
    return { id: reviewer.id, name: reviewer.dosen.nama_lengkap, result: latest?.hasil_review ?? null,
      note: latest?.catatan_reviewer ?? null };
  });
  return { rows, total: rows.length, layak: rows.filter((row) => row.result === 'LAYAK').length };
}

/** Satu baris per persyaratan dokumen beserta berkas terkininya (bila sudah diunggah). */
export function documentRows(detail) {
  const files = detail.dokumen_pengajuan ?? [];
  return (detail.requirements ?? []).map((rule) => ({
    rule, name: rule.jenis_dokumen.nama_jenis,
    file: files.find((file) => file.persyaratan_pengajuan_id === rule.id) ?? null,
  }));
}

/** Pembimbing aktif pengajuan sebelumnya yang akan diteruskan saat ACC. */
export function inheritedSupervisor(detail) {
  const assignment = (detail.penugasan_dosen ?? []).find((item) => item.jenis_penugasan === 'PEMBIMBING'
    && item.status_penugasan === 'AKTIF' && item.pengajuan_id === detail.pengajuan_sebelumnya_id);
  return assignment?.dosen ?? null;
}

/** Pembimbing yang sudah ditetapkan pada pengajuan ini (setelah ACC). */
export function currentSupervisor(detail) {
  const assignment = (detail.penugasan_dosen ?? []).find((item) => item.jenis_penugasan === 'PEMBIMBING'
    && item.status_penugasan === 'AKTIF' && item.pengajuan_id === detail.id);
  return assignment?.dosen ?? null;
}

/** Keputusan hanya dapat diambil selama pengajuan masih menunggu keputusan. */
export const isAwaitingDecision = (detail) => detail?.status_pengajuan === 'DIAJUKAN';
