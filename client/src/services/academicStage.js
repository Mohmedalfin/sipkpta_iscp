export const studentGuidanceBase = (stage) => stage === 'ISCP' ? '/api/mahasiswa/pengajuan-iscp' : '/api/pengajuan';
export const supervisorGuidanceBase = (stage) =>
  isContinuationStage(stage) ? '/api/pembimbing/bimbingan-' + stage.toLowerCase() : '/api/pembimbing/bimbingan';
export const supervisorGuidancePath = (stage) => '/pembimbing/bimbingan-' + stage.toLowerCase();
export const stageParams = (stage) => isContinuationStage(stage) ? { tahap: stage } : undefined;

export const KAPRODI_WORKSPACE_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
export const KAPRODI_QUOTA_SCOPES = Object.freeze([...KAPRODI_WORKSPACE_STAGES, 'GABUNGAN']);

export function readKaprodiWorkspaceStage(value) {
  return KAPRODI_WORKSPACE_STAGES.includes(value) ? value : 'KP';
}

export const isContinuationStage = (stage) => stage === 'ISCP' || stage === 'TA';
export const supervisorSourceStage = (stage) => stage === 'TA' ? 'ISCP' : 'KP';

export function readKaprodiWorkspaceContext(params) {
  const context = {};
  for (const field of ['periode', 'pengajuan_id']) {
    const value = params.get(field);
    if (value && /^[1-9]\d*$/.test(value) && Number(value) <= 2147483647) context[field] = Number(value);
  }
  return context;
}

export function withKaprodiWorkspacePeriod(params, periodId) {
  const next = new URLSearchParams(params);
  next.delete('pengajuan_id');
  if (periodId) next.set('periode', periodId);
  else next.delete('periode');
  return next;
}
