import api from './api.js';
import { apiErrorMessage } from './apiError.js';
import { requireDetail } from '../utils/detailQuery.js';

export function adminApplicationErrorMessage(stage, error, defaultMessage = `Terjadi kesalahan pada pemeriksaan pengajuan ${stage}.`) {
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
    return `Berkas persyaratan ${stage} belum lengkap.`;
  }
  if (code === 'CATEGORIES_NOT_APPROVED') {
    return 'Kategori Berkas dan Nilai harus berstatus OK Lengkap sebelum ACC dapat diputuskan.';
  }
  if (code === 'APPLICATION_LOCKED') {
    return `Pengajuan ${stage} ini sudah berstatus final dan terkunci.`;
  }
  if (stage === 'TA' && code === 'VALIDATION_ERROR') {
    return 'Data pemeriksaan TA tidak valid. Periksa isian dan coba lagi.';
  }
  if (code === 'KP_PREREQUISITE_INCOMPLETE') {
    return 'Prasyarat kelulusan Kerja Praktik (KP) belum dipenuhi oleh mahasiswa.';
  }
  return apiErrorMessage(error, { fallback: defaultMessage });
}

export function createAdminApplicationApi(stage) {
  const basePath = '/api/admin-prodi/pengajuan-' + stage.toLowerCase();

  async function list({
    page = 1,
    limit = 20,
    search = '',
    periode,
    jalur,
    status_pengajuan = '',
    status_berkas = '',
    status_nilai = '',
    antrean = '',
    ringkasan,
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
    if (ringkasan) params.ringkasan = ringkasan;

    const response = await api.get(basePath, { params, signal });
    return response.data?.data;
  }

  async function detail(id, { signal } = {}) {
    const response = await api.get(`${basePath}/${id}`, { signal });
    return response.data?.data;
  }

  /** Query options for the review workspace; realtime events refresh this family. */
  function detailQuery(id) {
    return {
      queryKey: [`${stage.toLowerCase()}-admin-detail`, id],
      queryFn: async ({ signal }) => requireDetail(await detail(id, { signal }), id,
        `Detail pengajuan ${stage} tidak tersedia. Coba lagi.`),
    };
  }

  async function downloadDocument(id, dokumenId, { signal } = {}) {
    const response = await api.get(`${basePath}/${id}/dokumen/${dokumenId}/file`, {
      responseType: 'blob',
      signal,
    });
    return response.data;
  }

  async function examine(id, category, payload) {
    const endpoint = category === 'BERKAS' ? 'pemeriksaan-berkas' : 'pemeriksaan-nilai';
    const response = await api.patch(`${basePath}/${id}/${endpoint}`, payload);
    return response.data?.data;
  }

  async function decide(id, payload) {
    const response = await api.post(`${basePath}/${id}/keputusan`, payload);
    return response.data?.data;
  }

  async function approveSelected(items) {
    const { data } = await api.post(`${basePath}/acc-terpilih`, { konfirmasi: true, items }, { timeout: 25000 });
    return data.data;
  }

  return { list, detail, detailQuery, downloadDocument, examine, decide, approveSelected,
    errorMessage: (error, fallback) => adminApplicationErrorMessage(stage, error, fallback) };
}
