export function currentDocumentVersions(documents) {
  return Object.fromEntries(documents.filter((item) => item.dokumen_terkini)
    .map(({ kode_jenis, dokumen_terkini }) => [kode_jenis, dokumen_terkini.versi]));
}

export const dataDiriApprovalPolicy = {
  canSelect: (student) => student.lengkap && student.status_verifikasi === 'BELUM_DIVERIFIKASI',
  readDetail(detail) {
    const id = detail.mahasiswa?.id;
    const payload = detail.kelengkapan?.lengkap && detail.verifikasi?.status_verifikasi === 'BELUM_DIVERIFIKASI'
      ? { mahasiswa_id: id, expectedVersions: currentDocumentVersions(detail.dokumen) } : null;
    return { id, payload };
  },
  failureId: (details) => details?.[0]?.mahasiswa_id,
  successMessage: (total) => `Verifikasi data diri selesai untuk ${total} mahasiswa.`,
};

export const dataDiriApprovalCopy = {
  unit: 'mahasiswa',
  action: 'Verifikasi Data Diri Terpilih',
  title: 'Verifikasi Berkas Mahasiswa Terpilih?',
  confirm: 'Verifikasi Terpilih',
  hint: 'Buka detail untuk memeriksa semua berkas wajib sebelum memilih mahasiswa.',
  fallback: 'Mahasiswa',
  describe: (total) => `Konfirmasi bahwa seluruh berkas wajib dari ${total} mahasiswa berikut sudah diperiksa. Jika ada berkas yang belum siap atau versinya berubah, seluruh pilihan dibatalkan.`,
};
