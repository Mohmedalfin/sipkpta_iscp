import { TA_POLICY } from './ta-policy.service.js';
import { REGULAR_FINALIZATION_STATUSES, REGULAR_SUPERVISOR_SOURCE, regularFinalizationRows, readRegularFinalization, presentRegularFinalization } from './shared/finalisasi-readiness-core.service.js';
export { REGULAR_FINALIZATION_STATUSES as TA_FINALIZATION_STATUSES };
export { REGULAR_SUPERVISOR_SOURCE as TA_SUPERVISOR_SOURCE };
export function taFinalizationRows(filter) {
  return regularFinalizationRows(filter, TA_POLICY.stage);
}
export function readTaFinalization(db, id, prodiId) {
  return readRegularFinalization(db, id, prodiId, TA_POLICY.stage);
}
export function presentTaFinalization(row) {
  return presentRegularFinalization(row);
}
