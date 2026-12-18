import api from './api.js';
import { supervisorGuidanceBase } from './academicStage.js';
import { apiErrorMessage } from './apiError.js';
import { MAX_GUIDANCE_BULK_SESSIONS } from '../utils/bimbinganLimits.js';
import { canSelectBimbingan, isBimbinganInScope } from '../utils/bimbinganSelection.js';

import { BIMBINGAN_JENIS, SUBMITTED_BIMBINGAN_STATUS as BIMBINGAN_STATUS } from '../utils/bimbinganStatus.js';

export { BIMBINGAN_JENIS, DECISION_STATUS, SUBMITTED_BIMBINGAN_STATUS as BIMBINGAN_STATUS } from '../utils/bimbinganStatus.js';

/**
 * Mapping pesan error ramah pengguna untuk ruang kerja Dosen Pembimbing
 * @param {Error|object} error - Error dari Axios atau runtime
 * @param {string} defaultMessage - Pesan cadangan
 * @returns {string}
 */
export function bimbinganSupervisorErrorMessage(
  error,
  defaultMessage = 'Terjadi kesalahan saat memproses data bimbingan.'
) {
  const errData = error?.response?.data?.error;
  const code = errData?.code;

  if (code === 'BIMBINGAN_CONFLICT') {
    return (
      errData?.message ||
      'Data bimbingan telah diperbarui oleh mahasiswa atau sesi lain. Silakan muat ulang sebelum mengambil keputusan.'
    );
  }
  if (code === 'PROFILE_UNAVAILABLE') {
    return 'Profil dosen Anda belum lengkap atau belum terdaftar di sistem.';
  }
  if (code === 'BIMBINGAN_NOT_FOUND') {
    return 'Catatan bimbingan tidak ditemukan atau Anda bukan dosen pembimbing aktif mahasiswa ini.';
  }
  if (code === 'INVALID_STATUS_TRANSITION') {
    return 'Status bimbingan saat ini tidak dapat diproses untuk keputusan ini.';
  }
  if (code === 'CATATAN_REVISI_REQUIRED') {
    return 'Catatan revisi wajib diisi ketika meminta perbaikan kepada mahasiswa.';
  }
  if (code === 'CATATAN_DITOLAK_REQUIRED') {
    return 'Alasan penolakan wajib diisi untuk memberikan penjelasan kepada mahasiswa.';
  }
  if (code === 'BULK_VALIDASI_EMPTY') {
    return 'Pilih minimal satu sesi bimbingan yang berstatus Menunggu Validasi.';
  }
  if (code === 'BULK_VALIDASI_PARTIAL') {
    const details = errData?.details;
    if (details?.valid_count != null && details?.error_count != null) {
      return `Sebagian bimbingan gagal divalidasi (${details.valid_count} berhasil, ${details.error_count} gagal). Silakan periksa kembali.`;
    }
    return errData?.message || 'Sebagian bimbingan gagal divalidasi.';
  }
  if (code === 'ATTACHMENT_NOT_FOUND') {
    return 'Berkas lampiran tidak ditemukan atau telah dihapus.';
  }
  if (code === 'BIMBINGAN_UNAVAILABLE') {
    return (
      errData?.message ||
      'Pengajuan Kerja Praktik mahasiswa belum siap untuk bimbingan atau sudah selesai.'
    );
  }
  if (code === 'VALIDATION_ERROR') {
    return errData?.message || 'Data keputusan bimbingan tidak valid. Periksa isian Anda.';
  }
  if (code === 'RATE_LIMITED') {
    return 'Terlalu banyak permintaan dalam waktu singkat. Silakan tunggu beberapa saat.';
  }

  return apiErrorMessage(error, { fallback: defaultMessage });
}

/**
 * Mengambil daftar sesi bimbingan mahasiswa yang dibimbing dosen pada tahap aktif
 * @param {object} params - { page, limit, q, status_bimbingan, jenis_bimbingan, pengajuan_id, mahasiswa_id }
 * @param {object} [options] - { signal }
 * @returns {Promise<{ items: Array, pagination: object }>}
 */
export async function fetchSupervisorBimbinganList(params = {}, { signal, stage } = {}) {
  const cleanParams = {
    page: Math.max(1, parseInt(params.page, 10) || 1),
    limit: Math.min(100, Math.max(1, parseInt(params.limit, 10) || 10)),
  };

  const searchQuery = (params.q || params.search)?.trim();
  if (searchQuery) {
    cleanParams.q = searchQuery;
  }
  if (params.status_bimbingan && Object.values(BIMBINGAN_STATUS).includes(params.status_bimbingan) && params.status_bimbingan !== '') {
    cleanParams.status_bimbingan = params.status_bimbingan;
  }
  if (params.jenis_bimbingan && Object.values(BIMBINGAN_JENIS).includes(params.jenis_bimbingan) && params.jenis_bimbingan !== '') {
    cleanParams.jenis_bimbingan = params.jenis_bimbingan;
  }
  if (params.pengajuan_id && Number.isSafeInteger(parseInt(params.pengajuan_id, 10))) {
    cleanParams.pengajuan_id = parseInt(params.pengajuan_id, 10);
  }
  if (params.mahasiswa_id && Number.isSafeInteger(parseInt(params.mahasiswa_id, 10))) {
    cleanParams.mahasiswa_id = parseInt(params.mahasiswa_id, 10);
  }
  if (params.periode_id && Number.isSafeInteger(parseInt(params.periode_id, 10))) {
    cleanParams.periode_id = parseInt(params.periode_id, 10);
  }

  const response = await api.get(supervisorGuidanceBase(stage), {
    params: cleanParams,
    signal,
  });

  return {
    items: response?.data?.data?.items || [],
    pagination: response?.data?.data?.pagination || {
      page: cleanParams.page,
      limit: cleanParams.limit,
      total: 0,
      total_pages: 1,
    },
  };
}

export async function fetchSupervisorReadyBimbingan(params, { signal, stage, applications }) {
  const items = [];
  if (params.status_bimbingan && params.status_bimbingan !== BIMBINGAN_STATUS.MENUNGGU) {
    return items;
  }
  if (applications && ![...applications.values()].some((item) => item.boleh_validasi)) {
    return items;
  }

  let page = 1;
  let totalPages;
  do {
    const result = await fetchSupervisorBimbinganList({
      ...params,
      page,
      limit: 100,
      status_bimbingan: BIMBINGAN_STATUS.MENUNGGU,
    }, { signal, stage });
    signal?.throwIfAborted();
    items.push(...result.items.filter((item) =>
      canSelectBimbingan(item) && isBimbinganInScope(item, applications)));
    totalPages = result.pagination.total_pages;
    page += 1;
  } while (page <= totalPages && items.length <= MAX_GUIDANCE_BULK_SESSIONS);

  return items;
}

export async function fetchSupervisorStudents(stage, params, signal) {
  const response = await api.get(supervisorGuidanceBase(stage) + '/mahasiswa', { params, signal });
  return response.data.data;
}

export async function fetchSupervisorStudent(stage, studentId, signal) {
  const response = await api.get(supervisorGuidanceBase(stage) + '/mahasiswa/' + studentId, { signal });
  return response.data.data;
}

export async function fetchSupervisorBimbinganSummary({ signal, stage } = {}) {
  const response = await api.get(`${supervisorGuidanceBase(stage)}/ringkasan`, { signal });
  return response.data.data;
}

/**
 * Mengambil rincian lengkap satu sesi bimbingan beserta linimasa audit trail dan lampiran
 * @param {number|string} id - ID Sesi Bimbingan
 * @param {object} [options] - { signal }
 * @returns {Promise<object>}
 */
export async function fetchSupervisorBimbinganDetail(id, { signal, stage } = {}) {
  const response = await api.get(`${supervisorGuidanceBase(stage)}/${id}`, { signal });
  return response?.data?.data || null;
}

/**
 * Mengirim keputusan telaah pembimbing (Setujui / Perlu Perbaikan / Tolak)
 * @param {number|string} id - ID Sesi Bimbingan
 * @param {object} payload - { expected_versi_pengiriman, hasil, catatan }
 * @returns {Promise<object>}
 */
export async function submitSupervisorDecision(id, payload, stage) {
  const cleanPayload = {
    expected_versi_pengiriman: payload.expected_versi_pengiriman,
    hasil: payload.hasil || payload.status_bimbingan,
  };
  if (payload.catatan !== undefined) {
    cleanPayload.catatan = payload.catatan;
  }
  const response = await api.post(`${supervisorGuidanceBase(stage)}/${id}/keputusan`, cleanPayload);
  return response?.data?.data || null;
}

/**
 * Memvalidasi beberapa sesi bimbingan sekaligus (Bulk Validation)
 * @param {Array<{ bimbingan_id?: number, id?: number, expected_versi_pengiriman: number }>} items
 * @returns {Promise<object>}
 */
export async function submitSupervisorBulkValidation(items, stage) {
  const cleanItems = (items || []).map((item) => ({
    bimbingan_id: item.bimbingan_id ?? item.id,
    expected_versi_pengiriman: item.expected_versi_pengiriman,
  }));
  const response = await api.post(`${supervisorGuidanceBase(stage)}/bulk-validasi`, {
    konfirmasi_sudah_diperiksa: true,
    items: cleanItems,
  });
  return response?.data?.data || null;
}

/**
 * Mengunduh berkas lampiran materi bimbingan mahasiswa
 * @param {number|string} id - ID Sesi Bimbingan
 * @param {number|string} lampiranId - ID Lampiran Dokumen
 * @returns {Promise<{ data: Blob, filename: string }>}
 */
export async function downloadSupervisorAttachment(id, lampiranId, { signal, stage } = {}) {
  const response = await api.get(
    `${supervisorGuidanceBase(stage)}/${id}/lampiran/${lampiranId}/file`,
    { responseType: 'blob', signal }
  );

  let filename = 'lampiran-bimbingan.pdf';
  const disposition = response.headers?.['content-disposition'];
  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (match?.[1]) {
      filename = match[1].replace(/['"]/g, '');
    }
  }

  return {
    data: response.data,
    filename,
  };
}

/**
 * Memicu dialog unduh berkas di browser
 * @param {Blob} blob
 * @param {string} filename
 */
export function triggerBlobDownload(blob, filename = 'lampiran-bimbingan.pdf') {
  if (typeof window === 'undefined' || !window.URL) return;
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}
