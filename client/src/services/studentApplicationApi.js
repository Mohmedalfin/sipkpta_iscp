import api from './api.js';

export function createStudentApplicationApi({ basePath, eligibilityPath }) {
  async function getEligibility({ signal } = {}) {
    const response = await api.get(eligibilityPath, { signal });
    return response.data?.data || null;
  }

  async function list(params = {}, { signal } = {}) {
    const response = await api.get(basePath, { params, signal });
    return response.data?.data?.items || [];
  }

  async function getDetail(id, { signal } = {}) {
    const response = await api.get(`${basePath}/${id}`, { signal });
    return response.data?.data || null;
  }

  async function createDraft(payload) {
    const response = await api.post(basePath, payload);
    return response.data?.data;
  }

  async function updateDraft(id, payload) {
    const response = await api.patch(`${basePath}/${id}`, payload);
    return response.data?.data;
  }

  async function uploadDocument(id, kodeJenis, file) {
    const form = new FormData();
    form.append('kode_jenis', kodeJenis);
    form.append('file', file);

    const response = await api.post(`${basePath}/${id}/dokumen`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data?.data;
  }

  async function downloadDocument(id, docId, { signal } = {}) {
    const response = await api.get(`${basePath}/${id}/dokumen/${docId}/file`, {
      responseType: 'blob',
      signal,
    });
    return response.data;
  }

  async function submit(id) {
    const response = await api.post(`${basePath}/${id}/kirim`, {
      setuju_pernyataan: true,
    });
    return response.data?.data;
  }

  async function reviseAdministration(id, { aksi, kategori, fields }) {
    const response = await api.post(`${basePath}/${id}/revisi`, {
      aksi,
      kategori,
      fields,
    });
    return response.data?.data;
  }

  async function reviseProposal(id, { expected_dokumen_pengajuan_id, expected_versi_topik_id, catatan, topic, file }) {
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

    const response = await api.post(`${basePath}/${id}/revisi`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data?.data;
  }

  async function getHistory(id, { signal } = {}) {
    const response = await api.get(`${basePath}/${id}/riwayat`, { signal });
    return response.data?.data || null;
  }

  async function getReviews(id, { signal } = {}) {
    const response = await api.get(`${basePath}/${id}/review`, { signal });
    return response.data?.data || null;
  }

  return {
    getEligibility,
    list,
    getDetail,
    createDraft,
    updateDraft,
    uploadDocument,
    downloadDocument,
    submit,
    reviseAdministration,
    reviseProposal,
    getHistory,
    getReviews,
  };
}
