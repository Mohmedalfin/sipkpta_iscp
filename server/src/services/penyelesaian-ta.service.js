import { TA_POLICY } from './ta-policy.service.js';
import { getStageCompletion, approveStageCompletion } from './shared/penyelesaian-tahap-core.service.js';
import { findCompletedApplication, listStageReadiness } from './shared/penyelesaian-readiness-core.service.js';
import { getRegularEligibilityDetails } from './shared/pengajuan-reguler-context.service.js';
export function listReadiness(db, actor, query) {
  return listStageReadiness(db, actor, query, TA_POLICY.stage);
}
export function getCompletion(db, actor, id) {
  return getStageCompletion(db, actor, id, TA_POLICY.stage);
}
export function approveCompletion(db, actor, ids, note, {
  bulk = false
} = {}) {
  return approveStageCompletion(db, actor, ids, note, {
    bulk,
    stage: TA_POLICY.stage
  });
}
export async function getEligibility(db, actor) {
  const completed = await findCompletedApplication(db, actor, TA_POLICY.prerequisiteStage);
  const base = {
    basic_prerequisite_met: Boolean(completed),
    penyelesaian_iscp_id: completed?.penyelesaian_id ?? null,
    pengajuan_iscp_id: completed?.id ?? null,
    ...(completed ? {} : {
      reason_code: 'ISCP_BELUM_SELESAI'
    }),
    next_stage: 'TA',
    note: 'Kesiapan pengajuan TA diperiksa per periode dan jalur.'
  };
  return {
    ...base,
    ...(await getRegularEligibilityDetails(db, actor, base, TA_POLICY.stage))
  };
}
