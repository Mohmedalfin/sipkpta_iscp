const gates = [
  ['ACC_ADMIN', 'ACC Administratif Admin Prodi', ['ACC_ADMIN_BELUM_TERSEDIA']],
  ['BERKAS', 'Berkas Persyaratan Lengkap', ['BERKAS_BELUM_LENGKAP']],
  ['NILAI', 'Kelayakan Akademik & SKS', ['NILAI_BELUM_LENGKAP']],
  ['DATA_DIRI', 'Verifikasi Data Diri Mahasiswa', ['DATA_DIRI_BELUM_TERVERIFIKASI']],
  ['ISCP_COMPLETION', 'Bukti Penyelesaian ISCP', ['BUKTI_ISCP_TIDAK_KONSISTEN']],
  ['PROPOSAL', 'Proposal Terkini & Versi Topik', ['PROPOSAL_TERKINI_TIDAK_TERSEDIA']],
  ['REVIEW', 'Review Proposal TA (Semua LAYAK)', ['REVIEWER_AKTIF_BELUM_ADA', 'REVIEW_TERKINI_BELUM_LAYAK']],
];

const reasonsByCode = {
  BUKTI_ISCP_TIDAK_KONSISTEN: 'Bukti penyelesaian ISCP belum tersedia atau perlu diverifikasi.',
  PEMBIMBING_ISCP_AMBIGU: 'Ada lebih dari satu penugasan Pembimbing ISCP yang perlu diperiksa.',
  PEMBIMBING_ISCP_TIDAK_DITEMUKAN: 'Penugasan Pembimbing pada ISCP asal tidak ditemukan.',
  PEMBIMBING_ISCP_TIDAK_ELIGIBLE: 'Pembimbing ISCP tidak memenuhi syarat untuk diwariskan. Gunakan penetapan manual jika tersedia.',
  PEMBIMBING_AKTIF_TIDAK_VALID: 'Penugasan Pembimbing aktif perlu diperiksa.',
  MAHASISWA_TIDAK_AKTIF: 'Akun atau data mahasiswa tidak aktif.',
  APPLICATION_CLOSED: 'Pengajuan sudah selesai atau ditutup.',
  APPLICATION_NOT_READY: 'Pengajuan belum siap untuk penetapan Pembimbing.',
  SUPERVISION_STARTED: 'Bimbingan sudah dimulai. Penggantian Pembimbing terkunci.',
};

export function getTaSupervisorReadiness(detail) {
  const reasons = new Set([...(detail.reasons ?? []), ...(detail.alasan_aksi_tidak_tersedia ?? [])]);
  return {
    gates: gates.map(([id, title, codes]) => ({ id, title, passed: !codes.some((code) => reasons.has(code)) })),
    notices: [...reasons].map((code) => reasonsByCode[code]).filter(Boolean),
  };
}
