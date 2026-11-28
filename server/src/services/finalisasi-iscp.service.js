import { ISCP_POLICY } from './iscp-policy.service.js';
import { reconcileRegularSupervisor, retryRegularInheritance, assignRegularSupervisorManually, assignRegularSupervisorInTransaction, replaceRegularSupervisor, replaceRegularSupervisorInTransaction, publishRegularSupervisorInTransaction, listRegularSupervisorCandidates } from './shared/supervisor-inheritance.service.js';
export function reconcileIscpSupervisor(tx, id, actorUserId) {
  return reconcileRegularSupervisor(tx, id, actorUserId, ISCP_POLICY.stage);
}
export function retryIscpInheritance(db, actorUserId, id) {
  return retryRegularInheritance(db, actorUserId, id, ISCP_POLICY.stage);
}
export function assignIscpSupervisorManually(db, actorUserId, id, input) {
  return assignRegularSupervisorManually(db, actorUserId, id, input, ISCP_POLICY.stage);
}
export function assignIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  return assignRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, ISCP_POLICY.stage);
}
export function replaceIscpSupervisor(db, actorUserId, id, input) {
  return replaceRegularSupervisor(db, actorUserId, id, input, ISCP_POLICY.stage);
}
export function replaceIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  return replaceRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, ISCP_POLICY.stage);
}
export function publishIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  return publishRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, ISCP_POLICY.stage);
}
export function listIscpSupervisorCandidates(db, actorUserId, id, candidateOptions) {
  return listRegularSupervisorCandidates(db, actorUserId, id, candidateOptions, ISCP_POLICY.stage);
}
