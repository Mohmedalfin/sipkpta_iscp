import api from './api.js';
import { apiErrorMessage } from './apiError.js';

const BASE_PATH = '/api/admin-prodi/pengajuan-iscp';

/**
 * Status pengajuan administratif ISCP
 */
export const ADMIN_ISCP_STATUS_PENGAJUAN = Object.freeze({
  DIAJUKAN: 'DIAJUKAN',
  ACC: 'ACC',
  TIDAK_ACC: 'TIDAK_ACC',
});

/**
 * Status pemeriksaan kategori Berkas dan Nilai
 */
export const ADMIN_ISCP_CATEGORY_STATUS = Object.freeze({
  BELUM_DIPERIKSA: 'BELUM_DIPERIKSA',
  BELUM_OK: 'BELUM_OK',
  OK_LENGKAP: 'OK_LENGKAP',
});

/**
 * Helper ekstraksi pesan error backend ramah pengguna untuk Admin Prodi ISCP
 * @param {Error|object} error - Error objek dari Axios atau network
 * @param {string} defaultMessage - Pesan cadangan
 * @returns {string}
 */
export function adminPengajuanIscpErrorMessage(error, defaultMessage = 'Terjadi kesalahan pada pemeriksaan pengajuan ISCP.') {
  const errData = error?.response?.data?.error;
  const code = errData?.code;

  if (code === 'STALE_SNAPSHOT') {
    return 'Data pengajuan telah diperbarui oleh mahasiswa atau pengguna lain. Halaman akan dimuat ulang.';
  }
  if (code === 'REVISION_PENDING') {
    return 'Kategori masih berstatus BELUM OK dan menunggu perbaikan resmi dari mahasiswa.';
  }
  if (code === 'PERSONAL_DATA_NOT_VERIFIED') {
    return 'Data diri mahasiswa belum diverifikasi lengkap (6/6 berkas identitas wajib).';
  }
  if (code === 'INCOMPLETE_DOCUMENTS') {
    return 'Berkas persyaratan ISCP belum lengkap.';
  }
  if (code === 'CATEGORIES_NOT_APPROVED') {
    return 'Kategori Berkas dan Nilai harus berstatus OK Lengkap sebelum ACC dapat diputuskan.';
  }
  if (code === 'APPLICATION_LOCKED') {
    return 'Pengajuan ISCP ini sudah berstatus final dan terkunci.';
  }
  if (code === 'KP_PREREQUISITE_INCOMPLETE') {
    return 'Prasyarat kelulusan Kerja Praktik (KP) belum dipenuhi oleh mahasiswa.';
  }
  return apiErrorMessage(error, { fallback: defaultMessage });
}

/**
 * Mengambil daftar pengajuan ISCP mahasiswa untuk Admin Prodi
 * @param {object} params
 * @param {number} [params.page=1]
 * @param {number} [params.limit=20]
 * @param {string} [params.search='']
 * @param {number|string} [params.periode]
 * @param {string} [params.jalur]
 * @param {string} [params.status_pengajuan='']
 * @param {string} [params.status_berkas='']
 * @param {string} [params.status_nilai='']
 * @returns {Promise<{ items: Array, pagination: object }>}
 */
export async function fetchAdminIscpApplications({
  page = 1,
  limit = 20,
  search = '',
  periode,
  jalur,
  status_pengajuan = '',
  status_berkas = '',
  status_nilai = '',
  antrean = '',
} = {}, { signal } = {}) {
  const params = {};
  if (page) params.page = page;
  if (limit) params.limit = limit;
  if (search && search.trim()) params.search = search.trim();
  if (periode) params.periode = Number(periode);
  if (jalur && jalur.trim()) params.jalur = jalur.trim();
  if (status_pengajuan && status_pengajuan.trim()) params.status_pengajuan = status_pengajuan.trim();
  if (status_berkas && status_berkas.trim()) params.status_berkas = status_berkas.trim();
  if (status_nilai && status_nilai.trim()) params.status_nilai = status_nilai.trim();
  if (antrean) params.antrean = antrean;

  const response = await api.get(BASE_PATH, { params, signal });
  return response.data?.data;
}

/**
 * Mengambil detail lengkap pengajuan ISCP mahasiswa termasuk snapshot concurrency
 * @param {number|string} id - ID Pengajuan
 * @returns {Promise<object>} Detail pengajuan dengan field snapshot SHA-256
 */
export async function fetchAdminIscpDetail(id, { signal } = {}) {
  const response = await api.get(`${BASE_PATH}/${id}`, { signal });
  return response.data?.data;
}

/**
 * Mengunduh berkas PDF persyaratan ISCP secara privat
 * @param {number|string} id - ID Pengajuan
 * @param {number|string} dokumenId - ID Dokumen Pengajuan
 * @returns {Promise<Blob>} Binary PDF blob
 */
export async function downloadAdminIscpDocumentFile(id, dokumenId, { signal } = {}) {
  const response = await api.get(`${BASE_PATH}/${id}/dokumen/${dokumenId}/file`, {
    responseType: 'blob',
    signal,
  });
  return response.data;
}

/**
 * Mengirim hasil pemeriksaan per kategori (BERKAS atau NILAI)
 * @param {number|string} id - ID Pengajuan
 * @param {'BERKAS'|'NILAI'} category
 * @param {object} payload - { expected_snapshot, status, catatan, dokumen }
 */
export async function examineAdminIscpCategory(id, category, payload) {
  const endpoint = category === 'BERKAS' ? 'pemeriksaan-berkas' : 'pemeriksaan-nilai';
  const response = await api.patch(`${BASE_PATH}/${id}/${endpoint}`, payload);
  return response.data?.data;
}

/**
 * Mengirim keputusan akhir administratif (ACC / TIDAK_ACC)
 * @param {number|string} id - ID Pengajuan
 * @param {object} payload - { expected_snapshot, status: 'ACC'|'TIDAK_ACC', catatan }
 */
export async function decideAdminIscpApplication(id, payload) {
  const response = await api.post(`${BASE_PATH}/${id}/keputusan`, payload);
  return response.data?.data;
}
