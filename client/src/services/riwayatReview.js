import api from './api.js';

export async function fetchReviewHistory(params, { signal } = {}) {
  return (await api.get('/api/reviewer/riwayat', { params, signal })).data.data;
}

export async function fetchReviewHistoryDetail(applicationId, { signal } = {}) {
  return (await api.get(`/api/reviewer/riwayat/${applicationId}`, { signal })).data.data;
}

/** @param {'proposal'|'review-sheets'} kind */
export async function fetchHistoryFile(applicationId, kind, documentId) {
  return (await api.get(`/api/reviewer/riwayat/${applicationId}/${kind}/${documentId}/file`,
    { responseType: 'blob' })).data;
}
