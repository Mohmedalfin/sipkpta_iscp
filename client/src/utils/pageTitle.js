export const APP_NAME = 'SIPKITA UTY';

const TITLES = {
  '/login': 'Masuk',
  '/lupa-kata-sandi': 'Lupa Kata Sandi',
  '/atur-ulang-kata-sandi': 'Atur Ulang Kata Sandi',
  '/mahasiswa/dashboard': 'Dashboard Mahasiswa',
  '/mahasiswa/profil': 'Profil Saya',
  '/mahasiswa/dokumen': 'Dokumen Data Diri',
  '/mahasiswa/pengajuan/kp': 'Pengajuan KP',
  '/mahasiswa/pengajuan/iscp': 'Pengajuan ISCP',
  '/mahasiswa/pengajuan/ta': 'Pengajuan Tugas Akhir',
  '/mahasiswa/perpanjangan': 'Perpanjangan',
  '/mahasiswa/perubahan-judul': 'Perubahan Judul',
  '/mahasiswa/riwayat': 'Riwayat Akademik',
  '/mahasiswa/bimbingan/kp': 'Bimbingan KP',
  '/mahasiswa/bimbingan/iscp': 'Bimbingan ISCP',
  '/mahasiswa/bimbingan/ta': 'Bimbingan Tugas Akhir',
  '/mahasiswa/seminar': 'Jadwal Seminar',
  '/admin-prodi/dashboard': 'Dashboard Admin Prodi',
  '/admin-prodi/master/mahasiswa': 'Data Mahasiswa',
  '/admin-prodi/master/dosen': 'Data Dosen',
  '/admin-prodi/manajemen-akun': 'Manajemen Akun',
  '/admin-prodi/verifikasi-data-diri': 'Verifikasi Data Diri',
  '/admin-prodi/verifikasi-pengajuan-kp': 'Verifikasi Pengajuan KP',
  '/admin-prodi/verifikasi-pengajuan-iscp': 'Verifikasi Pengajuan ISCP',
  '/admin-prodi/verifikasi-pengajuan-ta': 'Verifikasi Pengajuan TA',
  '/admin-prodi/pengaturan-akademik': 'Persyaratan dan Fitur',
  '/kaprodi/dashboard': 'Dashboard Kaprodi',
  '/kaprodi/penugasan-reviewer': 'Penugasan Reviewer',
  '/kaprodi/penugasan-reviewer/beban': 'Beban Reviewer',
  '/kaprodi/manajemen-pembimbing': 'Manajemen Pembimbing',
  '/kaprodi/manajemen-pembimbing/kuota': 'Kuota Bimbingan',
  '/kaprodi/perpanjangan': 'Perpanjangan',
  '/kaprodi/monitoring': 'Monitoring Mahasiswa',
  '/kaprodi/seminar': 'Jadwal Seminar',
  '/reviewer/dashboard': 'Dashboard Reviewer',
  '/reviewer/review-kp': 'Review Proposal KP',
  '/reviewer/review-iscp': 'Review Proposal ISCP',
  '/reviewer/review-ta': 'Review Proposal TA',
  '/reviewer/riwayat': 'Riwayat Review',
  '/pembimbing/dashboard': 'Dashboard Pembimbing',
  '/pembimbing/bimbingan-kp': 'Bimbingan KP',
  '/pembimbing/bimbingan-iscp': 'Bimbingan ISCP',
  '/pembimbing/bimbingan-ta': 'Bimbingan TA',
  '/pembimbing/acc-penyelesaian': 'Validasi & ACC Tahap',
  '/pembimbing/seminar': 'Jadwal Seminar',
};

/** Judul tab peramban (dan nama bookmark) untuk sebuah path. */
export function pageTitle(pathname = '') {
  const path = pathname.replace(/\/+$/, '');
  const guidance = path.match(/^\/pembimbing\/bimbingan-(kp|iscp|ta)\/(antrean|mahasiswa\/[^/]+)$/);
  let title = TITLES[path];
  if (guidance) {
    title = `${guidance[2] === 'antrean' ? 'Antrean Validasi' : 'Detail Bimbingan'} ${guidance[1].toUpperCase()}`;
  } else if (!title) {
    // Halaman rincian per dosen memakai judul halaman induknya.
    title = TITLES[path.slice(0, path.lastIndexOf('/'))];
  }
  return title ? `${title} — ${APP_NAME}` : APP_NAME;
}
