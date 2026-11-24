export const studentGuidanceBase = (stage) => stage === 'ISCP' ? '/api/mahasiswa/pengajuan-iscp' : '/api/pengajuan';
export const supervisorGuidanceBase = (stage) => stage === 'ISCP' ? '/api/pembimbing/bimbingan-iscp' : '/api/pembimbing/bimbingan';
export const stageParams = (stage) => stage === 'ISCP' ? { tahap: stage } : undefined;

export function readKaprodiWorkspaceContext(params) {
  const context = {};
  for (const field of ['periode', 'pengajuan_id']) {
    const value = params.get(field);
    if (value && /^[1-9]\d*$/.test(value) && Number(value) <= 2147483647) context[field] = Number(value);
  }
  return context;
}
