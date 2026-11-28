import { TA_POLICY } from './ta-policy.service.js';
import { reconcileRegularSupervisor, retryRegularInheritance, assignRegularSupervisorManually, assignRegularSupervisorInTransaction, replaceRegularSupervisor, replaceRegularSupervisorInTransaction, publishRegularSupervisorInTransaction, listRegularSupervisorCandidates } from './shared/supervisor-inheritance.service.js';
export function reconcileTaSupervisor(tx, id, actorUserId) {
  return reconcileRegularSupervisor(tx, id, actorUserId, TA_POLICY.stage);
}
export function retryTaInheritance(db, actorUserId, id) {
  return retryRegularInheritance(db, actorUserId, id, TA_POLICY.stage);
}
export function assignTaSupervisorManually(db, actorUserId, id, input) {
  return assignRegularSupervisorManually(db, actorUserId, id, input, TA_POLICY.stage);
}
export function assignTaSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  return assignRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, TA_POLICY.stage);
}
export function replaceTaSupervisor(db, actorUserId, id, input) {
  return replaceRegularSupervisor(db, actorUserId, id, input, TA_POLICY.stage);
}
export function replaceTaSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  return replaceRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, TA_POLICY.stage);
}
export function publishTaSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  return publishRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, TA_POLICY.stage);
}
export function listTaSupervisorCandidates(db, actorUserId, id, candidateOptions) {
  return listRegularSupervisorCandidates(db, actorUserId, id, candidateOptions, TA_POLICY.stage);
}
