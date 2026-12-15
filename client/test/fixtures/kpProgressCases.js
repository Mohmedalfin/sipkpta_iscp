// Kasus uji tampilan progres KP. Dipakai untuk membandingkan keluaran markup dengan golden file.
const topic = { id: 7, judul_penelitian: 'Sistem Informasi Gudang', objek_penelitian: 'PT Maju Jaya', lokasi_penelitian: 'Bandung' };
const lecturer = { nama_lengkap: 'Dr. Budi Santoso', kode_dosen: 'BS' };
const base = {
  id: 11, nomor_pengajuan: 'KP-2026-0011', pilihan_topik: 'BARU', status_pengajuan: 'DIAJUKAN',
  status_pemeriksaan_berkas: 'BELUM_DIPERIKSA', status_pemeriksaan_akademik: 'BELUM_DIPERIKSA',
  diajukan_at: '2026-10-01T03:00:00.000Z', versi_topik: topic, usulan_pembimbing: lecturer, pembimbing: null,
  periode_akademik: { tahun_ajaran: '2026/2027', semester: 'Ganjil', tanggal_selesai: '2027-01-31T16:59:00.000Z' },
};
const review = (result, extra = {}) => ({
  penugasan_id: extra.id || 1, reviewer: { nama_lengkap: extra.name ?? 'Siti Aminah' }, status_penugasan: extra.status || 'AKTIF',
  hasil_versi_terkini: result,
  riwayat: [{ dokumen_pengajuan_id: 99, versi_topik_id: 7, reviewed_at: '2026-10-05T04:00:00.000Z', catatan_reviewer: extra.note ?? 'Perjelas metodologi.' }],
});
const reviews = (items, notes = []) => ({ dokumen_pengajuan_id: 99, versi_proposal: 2, items, riwayat_revisi: notes, rekap: {} });
const jadwal = { tahun_ajaran: '2026/2027', semester: 'Ganjil', tgl_selesai: '2027-01-31T16:59:00.000Z', is_open: true };

export const KP_PROGRESS_CASES = {
  draft: { pengajuan: { ...base, status_pengajuan: 'DRAFT', diajukan_at: null } },
  submitted: { pengajuan: base, jadwal, dataDiri: { lengkap: true, jumlah_terunggah: 6, jumlah_wajib: 6 } },
  submittedNoSchedule: { pengajuan: { ...base, periode_akademik: null }, dataDiri: { lengkap: false } },
  adminRevision: { pengajuan: { ...base, status_pemeriksaan_berkas: 'BELUM_OK' } },
  verified: { pengajuan: { ...base, status_pemeriksaan_berkas: 'OK_LENGKAP', status_pemeriksaan_akademik: 'OK_LENGKAP' }, jadwal: { ...jadwal, is_open: false } },
  reviewing: {
    pengajuan: { ...base, status_pemeriksaan_berkas: 'OK_LENGKAP', status_pemeriksaan_akademik: 'OK_LENGKAP' },
    reviews: reviews([review('BELUM_DIREVIEW', { note: '' }), review('LAYAK', { id: 2, name: 'Andi Wijaya' })]),
  },
  needsRevision: {
    pengajuan: { ...base, status_pemeriksaan_berkas: 'OK_LENGKAP', status_pemeriksaan_akademik: 'OK_LENGKAP' },
    reviews: reviews([review('TIDAK_LAYAK'), review('LAYAK', { id: 2, name: '' })], [{ dokumen_pengajuan_id: 98, nomor_versi: 1, catatan_perbaikan: 'Perbaiki bab 1\nTambah referensi' }]),
  },
  reviewError: { pengajuan: base, reviewError: 'Catatan reviewer belum dapat dimuat.' },
  accWithOfficialSupervisor: {
    pengajuan: { ...base, status_pengajuan: 'ACC', status_pemeriksaan_berkas: 'OK_LENGKAP', status_pemeriksaan_akademik: 'OK_LENGKAP', pembimbing: { dosen: { nama_lengkap: 'Prof. Citra Dewi' } }, pilihan_topik: 'LANJUT' },
    reviews: reviews([review('LAYAK')]),
    jadwal,
  },
  accNoSupervisorWithRevision: {
    pengajuan: { ...base, status_pengajuan: 'ACC', usulan_pembimbing: null },
    reviews: reviews([review('TIDAK_LAYAK')]),
  },
  rejected: { pengajuan: { ...base, status_pengajuan: 'TIDAK_ACC', versi_topik: {}, nomor_pengajuan: null } },
  unknownStatus: { pengajuan: { ...base, status_pengajuan: 'ARSIP' } },
};
