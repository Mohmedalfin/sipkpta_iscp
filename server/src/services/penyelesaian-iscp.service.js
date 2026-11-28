import { ISCP_POLICY } from './iscp-policy.service.js';
import { getStageCompletion, approveStageCompletion } from './shared/penyelesaian-tahap-core.service.js';
import { findCompletedApplication, listStageReadiness } from './shared/penyelesaian-readiness-core.service.js';
import { getRegularEligibilityDetails } from './shared/pengajuan-reguler-context.service.js';
export function listReadiness(db, actor, query) {
  return listStageReadiness(db, actor, query, ISCP_POLICY.stage);
}
export function getCompletion(db, actor, id) {
  return getStageCompletion(db, actor, id, ISCP_POLICY.stage);
}
export function approveCompletion(db, actor, ids, note, {
  bulk = false
} = {}) {
  return approveStageCompletion(db, actor, ids, note, {
    bulk,
    stage: ISCP_POLICY.stage
  });
}
export async function getPrerequisite(db, actor) {
  const completed = await findCompletedApplication(db, actor, ISCP_POLICY.prerequisiteStage);
  const id = completed?.id ?? null;
  return {
    is_prasyarat_kp_terpenuhi: id !== null,
    prasyarat: id === null ? null : {
      tahap: 'KP',
      pengajuan_id: id,
      status_penyelesaian: 'SELESAI'
    },
    ...(id === null ? {
      reason_code: 'KP_BELUM_SELESAI'
    } : {}),
    next_stage: 'ISCP',
    note: 'Jadwal, dokumen, dan syarat pengajuan ISCP diperiksa terpisah.'
  };
}
export async function getEligibility(db, actor) {
  const base = await getPrerequisite(db, actor);
  return {
    ...base,
    ...(await getRegularEligibilityDetails(db, actor, base, ISCP_POLICY.stage))
  };
}
