import api from './api.js';
import { STUDENT_EXTENSION_QUERY } from './realtimeQueries.js';
import { apiBlobErrorMessage, apiErrorMessage } from './apiError.js';

const BASE_PATH = '/api/mahasiswa/perpanjangan';
const unwrap = (response) => response.data?.data ?? null;

export const EXTENSION_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
export const EXTENSION_CHOICES = Object.freeze({ LANJUT: 'LANJUT', BARU: 'BARU' });

/** Pesan galat backend perpanjangan sudah berbahasa Indonesia; fallback hanya untuk galat teknis. */
export const extensionErrorMessage = (error, fallback = 'Proses perpanjangan belum dapat diselesaikan. Coba lagi.') =>
  apiErrorMessage(error, { fallback });

export const extensionBlobErrorMessage = (error, fallback = 'Berkas perpanjangan belum dapat dimuat.') =>
  apiBlobErrorMessage(error, { fallback });

export const extensionEligibilityQuery = (stage) => ({
  queryKey: [STUDENT_EXTENSION_QUERY.eligibility, stage],
  queryFn: async ({ signal }) => unwrap(await api.get(`${BASE_PATH}/eligibility`, { params: { stage }, signal })),
});

export const extensionRequirementsQuery = (stage, topicChoice, enabled = true) => ({
  queryKey: [STUDENT_EXTENSION_QUERY.requirements, stage, topicChoice],
  queryFn: async ({ signal }) => unwrap(await api.get(`${BASE_PATH}/requirements`,
    { params: { stage, topicChoice }, signal })),
  enabled,
});

export const extensionListQuery = (stage) => ({
  queryKey: ['perpanjangan-list', stage],
  queryFn: async ({ signal }) => unwrap(await api.get(BASE_PATH, { params: { stage, limit: 100 }, signal })),
});

export const extensionDetailQuery = (id, enabled = true) => ({
  queryKey: ['perpanjangan-detail', id],
  queryFn: async ({ signal }) => unwrap(await api.get(`${BASE_PATH}/${id}`, { signal })),
  enabled: enabled && Boolean(id),
});

export const extensionApi = Object.freeze({
  createDraft: async (payload) => unwrap(await api.post(BASE_PATH, payload)),
  updateDraft: async (id, research) => unwrap(await api.patch(`${BASE_PATH}/${id}`, { research })),
  submit: async (id) => unwrap(await api.post(`${BASE_PATH}/${id}/submit`, { declarationAccepted: true })),
  getReviews: async (id, { signal } = {}) => unwrap(await api.get(`${BASE_PATH}/${id}/review`, { signal })),
  /** Revisi proposal jalur BARU; `research` (opsional) hanya memuat field topik yang berubah. */
  reviseProposal: async (id, { proposalId, topicVersionId, note, research, file }) => {
    const form = new FormData();
    form.append('proposalId', String(proposalId));
    form.append('topicVersionId', String(topicVersionId));
    if (note) form.append('note', note);
    if (research) form.append('research', JSON.stringify(research));
    form.append('file', file);
    return unwrap(await api.post(`${BASE_PATH}/${id}/proposal/revision`, form, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  uploadDocument: async (id, requirementId, file) => {
    const form = new FormData();
    form.append('requirementId', String(requirementId));
    form.append('file', file);
    return unwrap(await api.post(`${BASE_PATH}/${id}/documents`, form,
      { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  downloadDocument: async (id, documentId, { signal } = {}) => (await api.get(
    `${BASE_PATH}/${id}/documents/${documentId}/file`, { responseType: 'blob', signal })).data,
});
