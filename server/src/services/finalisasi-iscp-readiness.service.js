import { ISCP_POLICY } from './iscp-policy.service.js';
import { REGULAR_FINALIZATION_STATUSES, REGULAR_SUPERVISOR_SOURCE, regularFinalizationRows, readRegularFinalization, presentRegularFinalization } from './shared/finalisasi-readiness-core.service.js';
export { REGULAR_FINALIZATION_STATUSES as ISCP_FINALIZATION_STATUSES };
export { REGULAR_SUPERVISOR_SOURCE as ISCP_SUPERVISOR_SOURCE };
export function iscpFinalizationRows(filter) {
  return regularFinalizationRows(filter, ISCP_POLICY.stage);
}
export function readIscpFinalization(db, id, prodiId) {
  return readRegularFinalization(db, id, prodiId, ISCP_POLICY.stage);
}
export function presentIscpFinalization(row) {
  return presentRegularFinalization(row);
}
