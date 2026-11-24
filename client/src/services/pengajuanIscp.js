import api from './api.js';
import { apiErrorMessage } from './apiError.js';

export const ISCP_PATHS = Object.freeze({
  LANJUT: 'LANJUT',
  BARU: 'BARU',
});

export const ISCP_STATUS_PENGAJUAN = Object.freeze({
  DRAFT: 'DRAFT',
  DIAJUKAN: 'DIAJUKAN',
  ACC: 'ACC',
  TIDAK_ACC: 'TIDAK_ACC',
});

const BASE_PATH = '/api/mahasiswa/pengajuan-iscp';

/**
 * Pemetaan pesan kesalahan backend ke bahasa Indonesia yang ramah pengguna
 */
export function pengajuanIscpErrorMessage(error, defaultMessage = 'Terjadi kesalahan pada proses pengajuan ISCP.') {
  const errData = error?.response?.data?.error;
  const code = errData?.code;
  const backendMessage = errData?.message;

  if (code === 'KP_BELUM_SELESAI' || code === 'BUKTI_KP_TIDAK_KONSISTEN') {
    return 'Anda belum menyelesaikan Kerja Praktik (KP) atau bukti kelulusan KP belum disahkan oleh Pembimbing.';
  }
  if (code === 'KP_PRASYARAT_TIDAK_DITEMUKAN') {
    return 'Data pengajuan KP prasyarat tidak ditemukan pada akun Anda.';
  }
  if (code === 'PERSONAL_DATA_NOT_VERIFIED') {
    return 'Data diri Anda belum diverifikasi oleh Admin Program Studi. Harap lengkapi berkas data diri terlebih dahulu.';
  }
  if (code === 'APPLICATION_ALREADY_EXISTS') {
    return 'Anda sudah memiliki pengajuan ISCP pada periode akademik ini.';
  }
  if (code === 'APPLICATION_LOCKED') {
    return 'Pengajuan ISCP sedang dalam proses pemeriksaan dan tidak dapat diubah.';
  }
  if (code === 'APPLICATION_NOT_FOUND') {
    return 'Data pengajuan ISCP tidak ditemukan atau bukan milik Anda.';
  }
  if (code === 'JADWAL_BELUM_DIBUKA') {
    return 'Jadwal pendaftaran ISCP untuk periode ini belum dibuka oleh Program Studi.';
  }
  if (code === 'JADWAL_DITUTUP') {
    return 'Jadwal pendaftaran ISCP untuk periode ini telah ditutup.';
  }
  if (code === 'PERIODE_TIDAK_VALID') {
    return 'Periode akademik yang dipilih tidak aktif atau jadwal pendaftaran tidak tersedia.';
  }
  if (code === 'KONFIGURASI_ISCP_BELUM_SIAP') {
    return 'Konfigurasi persyaratan dokumen ISCP belum disiapkan oleh Program Studi.';
  }
  if (code === 'INVALID_CONTINUATION_THEME') {
    return 'Untuk jalur LANJUT, tema penelitian wajib mengikuti tema KP sebelumnya.';
  }
  if (code === 'KP_TOPIC_UNAVAILABLE') {
    return 'Data topik KP sebelumnya tidak ditemukan untuk melanjutkan ke jalur LANJUT.';
  }
  if (code === 'PROPOSAL_REQUIRED') {
    return 'Dokumen proposal ISCP wajib diunggah sebelum pengajuan dapat dikirim.';
  }
  if (code === 'REQUIRED_FILES_MISSING') {
    return 'Masih ada berkas persyaratan wajib yang belum diunggah.';
  }
  if (code === 'RATE_LIMITED') {
    return 'Terlalu banyak permintaan unggah berkas. Silakan coba kembali beberapa saat lagi.';
  }

  if (backendMessage && typeof backendMessage === 'string') {
    return backendMessage;
  }

  return apiErrorMessage(error, { fallback: defaultMessage });
}

/**
 * Mengambil data kelayakan pengajuan ISCP mahasiswa (prasyarat KP, tema, periode, prefill)
 */
export async function getIscpEligibility({ signal } = {}) {
  const response = await api.get('/api/mahasiswa/kelayakan-iscp', { signal });
  return response.data?.data || null;
}

/**
 * Mengambil daftar pengajuan ISCP milik mahasiswa saat ini
 */
export async function listAllOwnIscpApplications(params = {}, { signal } = {}) {
  const response = await api.get(BASE_PATH, { params, signal });
  return response.data?.data?.items || [];
}

/**
 * Mengambil detail lengkap satu pengajuan ISCP
 */
export async function getIscpApplicationDetail(id, { signal } = {}) {
  const response = await api.get(`${BASE_PATH}/${id}`, { signal });
  return response.data?.data || null;
}

/**
 * Membuat draf pengajuan ISCP baru
 */
export async function createIscpDraft(payload) {
  const response = await api.post(BASE_PATH, payload);
  return response.data?.data;
}

/**
 * Memperbarui isian draf pengajuan ISCP
 */
export async function updateIscpDraft(id, payload) {
  const response = await api.patch(`${BASE_PATH}/${id}`, payload);
  return response.data?.data;
}

/**
 * Mengunggah berkas dokumen persyaratan ISCP (multipart)
 */
export async function uploadIscpDocument(id, kodeJenis, file) {
  const form = new FormData();
  form.append('kode_jenis', kodeJenis);
  form.append('file', file);

  const response = await api.post(`${BASE_PATH}/${id}/dokumen`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data?.data;
}

/**
 * Mengunduh berkas dokumen pengajuan ISCP (Blob)
 */
export async function downloadIscpDocument(id, docId, { signal } = {}) {
  const response = await api.get(`${BASE_PATH}/${id}/dokumen/${docId}/file`, {
    responseType: 'blob',
    signal,
  });
  return response.data;
}

/**
 * Mengirim draf pengajuan ISCP ke status DIAJUKAN
 */
export async function submitIscpApplication(id) {
  const response = await api.post(`${BASE_PATH}/${id}/kirim`, {
    setuju_pernyataan: true,
  });
  return response.data?.data;
}

/**
 * Mengirim perbaikan administratif (berkas / nilai) yang diminta oleh Admin Prodi
 */
export async function reviseIscpAdministration(id, { aksi, kategori, fields }) {
  const response = await api.post(`${BASE_PATH}/${id}/revisi`, {
    aksi,
    kategori,
    fields,
  });
  return response.data?.data;
}

/**
 * Mengunggah revisi proposal yang diminta oleh Reviewer (multipart)
 */
export async function reviseIscpProposal(id, { expected_dokumen_pengajuan_id, expected_versi_topik_id, catatan, topic, file }) {
  const form = new FormData();
  form.append('expected_dokumen_pengajuan_id', String(expected_dokumen_pengajuan_id));
  form.append('expected_versi_topik_id', String(expected_versi_topik_id));
  if (catatan) form.append('catatan', catatan);
  if (topic) {
    if (topic.judul_penelitian) form.append('judul_penelitian', topic.judul_penelitian);
    if (topic.objek_penelitian) form.append('objek_penelitian', topic.objek_penelitian);
    if (topic.lokasi_penelitian) form.append('lokasi_penelitian', topic.lokasi_penelitian);
  }
  form.append('file', file);

  const response = await api.post(`${BASE_PATH}/${id}/revisi`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data?.data;
}

/**
 * Mengambil riwayat audit log status pengajuan ISCP
 */
export async function getIscpApplicationHistory(id, { signal } = {}) {
  const response = await api.get(`${BASE_PATH}/${id}/riwayat`, { signal });
  return response.data?.data || null;
}
