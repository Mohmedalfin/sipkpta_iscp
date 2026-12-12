import api from './api.js';
import { apiBlobErrorMessage, apiErrorMessage } from './apiError.js';
import { requireDetail } from '../utils/detailQuery.js';

const BASE_PATH = '/api/kaprodi/perpanjangan';
const unwrap = (response) => response.data?.data ?? null;

export const MAX_BULK_APPROVAL = 100;

/** Pesan galat backend perpanjangan sudah berbahasa Indonesia; fallback hanya untuk galat teknis. */
export const kaprodiExtensionErrorMessage = (error, fallback = 'Proses perpanjangan belum dapat diselesaikan. Coba lagi.') =>
  apiErrorMessage(error, { fallback });

export const kaprodiExtensionBlobErrorMessage = (error, fallback = 'Berkas perpanjangan belum dapat dimuat.') =>
  apiBlobErrorMessage(error, { fallback });

/** Baris yang boleh dicentang untuk ACC massal: seluruh syarat keputusan sudah dinilai terpenuhi server. */
export const canApproveExtension = (row) => Boolean(row?.siap_acc);

export async function fetchKaprodiExtensions(params, { signal } = {}) {
  return unwrap(await api.get(BASE_PATH, { params, signal }));
}

export const kaprodiExtensionDetailQuery = (id) => ({
  queryKey: ['kaprodi-perpanjangan-detail', id],
  queryFn: async ({ signal }) => requireDetail(unwrap(await api.get(`${BASE_PATH}/${id}`, { signal })), id,
    'Detail perpanjangan tidak tersedia. Coba lagi.'),
});

export const kaprodiExtensionApi = Object.freeze({
  examineDocument: async (id, documentId, { status, note }) =>
    unwrap(await api.patch(`${BASE_PATH}/${id}/documents/${documentId}`, { status, note: note || null })),
  assignReviewers: async (id, reviewerIds) =>
    unwrap(await api.post(`${BASE_PATH}/${id}/reviewers`, { reviewerIds })),
  decide: async (id, { decision, note }) =>
    unwrap(await api.post(`${BASE_PATH}/${id}/decision`, { decision, note: note || null })),
  approveBulk: async (ids) => unwrap(await api.post(`${BASE_PATH}/decision/bulk`, { ids })),
  downloadDocument: async (id, documentId, { signal } = {}) => (await api.get(
    `${BASE_PATH}/${id}/documents/${documentId}/file`, { responseType: 'blob', signal })).data,
});
