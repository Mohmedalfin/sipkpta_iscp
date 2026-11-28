export { COMPLETED as KP_COMPLETED, COMPLETION_HISTORY as KP_COMPLETION_HISTORY, validCompletionSnapshot as validKpCompletionSnapshot, COMPLETION_STATUSES, lockStageCompletionRules as lockKpCompletionRules, readStageReadiness as readKpReadiness, listStageReadiness as listKpReadiness, findCompletedApplication, presentReadiness, completionReasonMessage } from './shared/penyelesaian-readiness-core.service.js';
import { findCompletedApplication } from './shared/penyelesaian-readiness-core.service.js';

export async function findKpPrerequisite(db, actor) {
  return (await findCompletedApplication(db, actor, 'KP'))?.id ?? null;
}
