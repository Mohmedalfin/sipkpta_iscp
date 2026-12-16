import api from './api.js';
import { apiErrorMessage } from './apiError.js';
import { requireDetail } from '../utils/detailQuery.js';

const reviewerWorkspacePath = '/api/kaprodi/akademik/penugasan-reviewer';
const reviewSchedulePath = reviewerWorkspacePath + '/jadwal';
const reviewQuotaPath = reviewerWorkspacePath + '/kuota';

export async function fetchReviewerQuotas(periodId, params, signal) {
  return (await api.get(reviewQuotaPath + '/' + periodId, { params, signal })).data.data;
}

export async function fetchReviewerQuotaAssignments(periodId, lecturerId, params, signal) {
  const detail = `${reviewQuotaPath}/${periodId}/dosen/${lecturerId}/penugasan`;
  return (await api.get(detail, { params, signal })).data.data;
}

export async function saveReviewerQuota(periodId, lecturerId, body) {
  return (await api.put(`${reviewQuotaPath}/${periodId}/${lecturerId}`, body)).data.data;
}

export const canPublishReviewerDraft = (item) =>
  canAssignReviewer(item) && Boolean(item.proposal_terkini_id && item.draf_reviewer?.pilihan.length);

export function reviewerDraftNeedsReason({ draf_reviewer: draft }) {
  return Boolean(draft?.pilihan.length && draft.aktif.some((active) =>
    !draft.pilihan.some((choice) => choice.dosen_id === active.dosen_id)));
}

export async function saveReviewerDraft(stage, id, dosenIds, snapshot) {
  return (await api.put(`${reviewerWorkspacePath}/${id}/draf`, { dosen_ids: dosenIds, snapshot },
    { params: { tahap: stage } })).data.data;
}

export async function publishReviewerDrafts(stage, rows, alasan) {
  const items = rows.map(({ id, draf_reviewer }) => ({ id, snapshot: draf_reviewer.snapshot }));
  return (await api.post(reviewerWorkspacePath + '/tetapkan', { items, alasan },
    { params: { tahap: stage } })).data.data;
}

export async function fetchReviewSchedules(stage, signal) {
  return (await api.get(reviewSchedulePath, { params: { tahap: stage }, signal })).data.data;
}

export async function saveReviewSchedule(stage, periodId, values) {
  return (await api.put(`${reviewSchedulePath}/${periodId}`, values, { params: { tahap: stage } })).data.data;
}

export const canAssignReviewer = (application) => application.can_assign_reviewer ?? true;

/**
 * Status penugasan reviewer KP
 */
export const PENUGASAN_REVIEWER_STATUS = Object.freeze({
  ALL: '',
  BELUM_ADA: 'BELUM_ADA',
  SUDAH_ADA: 'SUDAH_ADA',
});

/**
 * Status pengajuan administratif KP
 */
export const STATUS_PENGAJUAN_KP = Object.freeze({
  ALL: '',
  DIAJUKAN: 'DIAJUKAN',
  ACC: 'ACC',
  TIDAK_ACC: 'TIDAK_ACC',
});

/**
 * Helper validasi & pembersihan parameter query agar sesuai dengan schema backend Kaprodi
 * @param {object} params
 * @returns {object}
 */
export function buildApplicationQueryParams(params = {}) {
  const clean = {};
  if (params.page && Number.isInteger(Number(params.page)) && Number(params.page) > 0) {
    clean.page = Number(params.page);
  }
  if (params.limit && Number.isInteger(Number(params.limit)) && Number(params.limit) > 0) {
    clean.limit = Number(params.limit);
  }
  if (typeof params.q === 'string' && params.q.trim()) {
    clean.q = params.q.trim();
  }
  if (params.periode && Number.isInteger(Number(params.periode))) clean.periode = Number(params.periode);
  if (['DIAJUKAN', 'ACC', 'TIDAK_ACC'].includes(params.status_pengajuan)) {
    clean.status_pengajuan = params.status_pengajuan;
  }
  if (['BELUM_ADA', 'SUDAH_ADA'].includes(params.status_penugasan_reviewer)) {
    clean.status_penugasan_reviewer = params.status_penugasan_reviewer;
  }
  if (['baru', 'lama'].includes(params.sort)) {
    clean.sort = params.sort;
  }
  if (['KP', 'ISCP', 'TA'].includes(params.tahap)) {
    clean.tahap = params.tahap;
  }
  if (['BELUM_DITUGASKAN', 'DALAM_REVIEW', 'REVIEW_SELESAI', 'SUDAH_DITUGASKAN'].includes(params.status)) {
    clean.status = params.status;
  }
  return clean;
}

/**
 * Helper pesan error ramah pengguna untuk modul Penugasan Reviewer Kaprodi
 * @param {Error|object} error - Error objek dari Axios atau response
 * @param {string} defaultMessage - Pesan cadangan
 * @returns {string}
 */
export function kaprodiReviewerKpErrorMessage(error, defaultMessage = 'Terjadi kesalahan pada penugasan reviewer.') {
  const errData = error?.response?.data?.error;
  const code = errData?.code;

  if (code === 'INVALID_REVIEWER') {
    return 'Dosen yang dipilih bukan kandidat Reviewer aktif pada Program Studi ini.';
  }
  if (code === 'APPLICATION_NOT_FOUND') {
    return 'Data pengajuan tidak ditemukan atau bukan milik Program Studi Anda.';
  }
  if (code === 'APPLICATION_FINALIZED') {
    return 'Dosen Pembimbing sudah ditetapkan; penugasan Reviewer sudah dikunci.';
  }
  if (code === 'ASSIGNMENT_LOCKED') {
    return 'Pengajuan tidak dapat menerima penugasan baru pada status saat ini.';
  }
  if (code === 'SAME_REVIEWER') {
    return 'Reviewer pengganti harus dosen yang berbeda dari reviewer saat ini.';
  }
  if (code === 'REVIEWER_ALREADY_ASSIGNED' || code === 'DUPLICATE_ASSIGNMENT') {
    return 'Dosen yang dipilih sudah ditugaskan sebagai Reviewer aktif pada pengajuan ini.';
  }
  if (code === 'ASSIGNMENT_NOT_FOUND' || code === 'REVIEWER_NOT_FOUND') {
    return 'Data penugasan reviewer aktif tidak ditemukan atau sudah dinonaktifkan.';
  }
  if (code === 'APPLICATION_NOT_ASSIGNABLE') {
    return 'Pengajuan ini tidak dapat menerima penugasan Reviewer baru.';
  }
  if (code === 'INVALID_APPLICATIONS') {
    return 'Satu atau lebih pengajuan tidak dapat menerima penugasan reviewer.';
  }
  if (code === 'PROPOSAL_UNAVAILABLE') {
    return 'Berkas proposal pengajuan belum tersedia atau belum diunggah.';
  }
  if (code === 'VALIDATION_ERROR') {
    return 'Parameter atau input penugasan tidak valid. Periksa kembali pilihan Anda.';
  }
  return apiErrorMessage(error, { fallback: defaultMessage });
}

/**
 * Mengambil daftar pengajuan mahasiswa untuk penugasan reviewer Kaprodi (Cross-Stage)
 * @param {object} params
 * @param {object} [options]
 * @returns {Promise<{ items: Array, pagination: object, summary?: object }>}
 */
export async function fetchKaprodiKpApplications(params = {}, { signal } = {}) {
  const cleanParams = buildApplicationQueryParams(params);
  const tahap = cleanParams.tahap || params.tahap;
  const url = tahap
    ? reviewerWorkspacePath
    : '/api/kaprodi/pengajuan';

  let query = { ...cleanParams };
  if (tahap) {
    query.tahap = tahap;
    if (params.draf_siap) query.draf_siap = '1';
    if (Number.isInteger(params.pengajuan_id) && params.pengajuan_id > 0) query.pengajuan_id = params.pengajuan_id;
    delete query.status_penugasan_reviewer;
    if (!query.status && cleanParams.status_penugasan_reviewer === 'BELUM_ADA') {
      query.status = 'BELUM_DITUGASKAN';
    }
    if (!query.status && cleanParams.status_penugasan_reviewer === 'SUDAH_ADA') {
      query.status = 'SUDAH_DITUGASKAN';
    }
  }

  const response = await api.get(url, { params: query, signal });
  return (
    response.data?.data || {
      items: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 1 },
    }
  );
}

/**
 * Mengambil detail lengkap satu pengajuan (termasuk info proposal & penugasan)
 * @param {number|string} id
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function fetchKaprodiKpDetail(id, { signal, stage } = {}) {
  const tahap = stage || 'KP';
  const url = stage
    ? `/api/kaprodi/akademik/penugasan-reviewer/${id}`
    : `/api/kaprodi/pengajuan/${id}`;
  const response = await api.get(url, { params: stage ? { tahap } : undefined, signal });
  const data = response.data?.data;
  return data?.item || data;
}

/** Query options for the reviewer assignment modal; realtime events refresh this family. */
export function kaprodiReviewerDetailQuery(id, stage) {
  return {
    queryKey: ['kaprodi-reviewer-detail', id, stage],
    queryFn: async ({ signal }) => requireDetail(await fetchKaprodiKpDetail(id, { stage, signal }), id,
      'Detail pengajuan tidak tersedia. Coba lagi.'),
  };
}

/**
 * Mengambil daftar kandidat dosen reviewer aktif
 * @param {object} params
 * @param {object} [options]
 * @returns {Promise<{ items: Array, pagination: object }>}
 */
export async function fetchReviewerCandidates(params = {}, { signal, stage } = {}) {
  const cleanParams = {};
  if (params.page) cleanParams.page = Number(params.page);
  if (params.limit) cleanParams.limit = Number(params.limit);
  if (params.q?.trim()) cleanParams.q = params.q.trim();
  if (params.pengajuan_id) cleanParams.pengajuan_id = Number(params.pengajuan_id);
  const tahap = params.tahap || stage;
  if (tahap) cleanParams.tahap = tahap;

  const url = tahap
    ? '/api/kaprodi/akademik/penugasan-reviewer/kandidat'
    : '/api/kaprodi/kandidat-reviewer';
  const response = await api.get(url, { params: cleanParams, signal });
  return response.data?.data || { items: [], pagination: { page: 1, limit: 20, total: 0, total_pages: 1 } };
}

/**
 * Mengambil daftar reviewer aktif dan histori pada satu pengajuan
 * @param {number|string} id
 * @returns {Promise<{ items: Array, jumlah_reviewer_aktif: number }>}
 */
export async function fetchApplicationReviewers(id, { stage } = {}) {
  const url = stage
    ? `/api/kaprodi/akademik/penugasan-reviewer/${id}`
    : `/api/kaprodi/pengajuan/${id}/reviewer`;
  const response = await api.get(url, { params: stage ? { tahap: stage } : undefined });
  const data = response.data?.data;
  const item = data?.item || data;
  return {
    items: item?.penugasan_dosen || item?.items || [],
    jumlah_reviewer_aktif: item?.jumlah_reviewer_aktif || 0,
  };
}

/**
 * Menugaskan satu atau beberapa reviewer ke pengajuan tertentu
 * @param {number|string} pengajuanId
 * @param {Array<number>} dosenIds
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function assignApplicationReviewers(pengajuanId, dosenIds, { stage } = {}) {
  const url = stage
    ? `/api/kaprodi/akademik/penugasan-reviewer/${pengajuanId}/reviewer`
    : `/api/kaprodi/pengajuan/${pengajuanId}/reviewer`;
  const response = await api.post(
    url,
    { dosen_ids: dosenIds.map(Number) },
    { params: stage ? { tahap: stage } : undefined }
  );
  return response.data?.data;
}

/**
 * Menugaskan satu dosen reviewer ke banyak pengajuan sekaligus (Shortcut Bulk Assignment)
 * @param {Array<number>} pengajuanIds
 * @param {number|string} dosenId
 * @param {object} [options]
 * @returns {Promise<{ created: number, already_assigned: number, items: Array }>}
 */
export async function assignBulkReviewers(pengajuanIds, dosenId, { stage } = {}) {
  const url = stage
    ? '/api/kaprodi/akademik/penugasan-reviewer/bulk'
    : '/api/kaprodi/penugasan-reviewer/bulk';
  const response = await api.post(
    url,
    {
      pengajuan_ids: pengajuanIds.map(Number),
      dosen_id: Number(dosenId),
    },
    { params: stage ? { tahap: stage } : undefined }
  );
  return response.data?.data;
}

/**
 * Mengganti reviewer aktif dengan reviewer baru disertai alasan
 * @param {number|string} penugasanId
 * @param {object} payload
 * @param {number} payload.dosen_id_baru
 * @param {string} payload.alasan
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function replaceApplicationReviewer(penugasanId, { dosen_id_baru, alasan }, { stage } = {}) {
  const url = stage
    ? `/api/kaprodi/akademik/penugasan-reviewer/penugasan/${penugasanId}/ganti`
    : `/api/kaprodi/penugasan-reviewer/${penugasanId}/ganti`;
  const response = await api.post(
    url,
    {
      dosen_id_baru: Number(dosen_id_baru),
      alasan,
    },
    { params: stage ? { tahap: stage } : undefined }
  );
  return response.data?.data;
}

/**
 * Menonaktifkan penugasan reviewer dengan alasan
 * @param {number|string} penugasanId
 * @param {string} alasan
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export async function deactivateApplicationReviewer(penugasanId, alasan, { stage } = {}) {
  const url = stage
    ? `/api/kaprodi/akademik/penugasan-reviewer/penugasan/${penugasanId}`
    : `/api/kaprodi/penugasan-reviewer/${penugasanId}`;
  const response = await api.patch(
    url,
    { alasan },
    { params: stage ? { tahap: stage } : undefined }
  );
  return response.data?.data;
}

/**
 * Mengunduh berkas dokumen proposal pengajuan (Cross-Stage)
 * @param {number|string} pengajuanId
 * @param {number|string} dokumenId
 * @param {object} [options]
 * @returns {Promise<Blob>}
 */
export async function downloadProposalDocument(pengajuanId, dokumenId, { stage } = {}) {
  const url = stage
    ? `/api/kaprodi/akademik/penugasan-reviewer/${pengajuanId}/dokumen/${dokumenId}/file`
    : `/api/kaprodi/pengajuan/${pengajuanId}/dokumen/${dokumenId}/file`;
  const response = await api.get(url, {
    params: stage ? { tahap: stage } : undefined,
    responseType: 'blob',
  });
  return response.data;
}
