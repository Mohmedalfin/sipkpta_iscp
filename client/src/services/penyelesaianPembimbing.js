import api from './api.js';

export const SUPERVISOR_COMPLETION_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);

function completionBase(stage) {
  if (!SUPERVISOR_COMPLETION_STAGES.includes(stage)) throw new Error('Tahap penyelesaian tidak didukung.');
  return '/api/pembimbing/penyelesaian-' + stage.toLowerCase();
}

export async function fetchSupervisorCompletionList(stage, params, signal) {
  return (await api.get(completionBase(stage), { params, signal })).data.data;
}

export async function fetchSupervisorCompletionDetail(stage, pengajuanId, signal) {
  return (await api.get(completionBase(stage) + '/' + pengajuanId, { signal })).data.data;
}

export async function approveSupervisorCompletion(stage, { applicationIds, note, bulk }) {
  const path = completionBase(stage) + (bulk ? '/acc-bulk' : '/' + applicationIds[0] + '/acc');
  const payload = { catatan_penyelesaian: note || null };
  if (bulk) payload.pengajuan_ids = applicationIds;
  return (await api.post(path, payload)).data.data;
}
