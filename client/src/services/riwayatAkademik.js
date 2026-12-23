import api from './api.js';
import { downloadKpDocumentFile } from './pengajuanKp.js';
import { iscpApplicationApi } from './pengajuanIscp.js';
import { taApplicationApi } from './pengajuanTa.js';
import { extensionApi } from './perpanjangan.js';

export async function fetchAcademicHistory({ signal } = {}) {
  const { data } = await api.get('/api/mahasiswa/riwayat', { signal });
  return data.data;
}

const regularDownloads = {
  KP: downloadKpDocumentFile,
  ISCP: (id, documentId) => iscpApplicationApi.downloadDocument(id, documentId),
  TA: (id, documentId) => taApplicationApi.downloadDocument(id, documentId),
};

/** Proposal satu pengajuan; jalur unduhnya mengikuti jenis pengajuan dan tahapnya. */
export function downloadHistoryProposal({ id, tahap, jenis, proposal_dokumen_id: documentId }) {
  return jenis === 'PERPANJANGAN'
    ? extensionApi.downloadDocument(id, documentId)
    : regularDownloads[tahap](id, documentId);
}
