import * as iscp from './finalisasi-iscp.service.js';
import * as ta from './finalisasi-ta.service.js';
import * as iscpReadiness from './finalisasi-iscp-readiness.service.js';
import * as taReadiness from './finalisasi-ta-readiness.service.js';
const stages = new Map([['ISCP', {
  reconcileRegularSupervisor: iscp.reconcileIscpSupervisor,
  retryRegularInheritance: iscp.retryIscpInheritance,
  assignRegularSupervisorManually: iscp.assignIscpSupervisorManually,
  assignRegularSupervisorInTransaction: iscp.assignIscpSupervisorInTransaction,
  replaceRegularSupervisor: iscp.replaceIscpSupervisor,
  replaceRegularSupervisorInTransaction: iscp.replaceIscpSupervisorInTransaction,
  publishRegularSupervisorInTransaction: iscp.publishIscpSupervisorInTransaction,
  listRegularSupervisorCandidates: iscp.listIscpSupervisorCandidates,
  regularFinalizationRows: iscpReadiness.iscpFinalizationRows,
  readRegularFinalization: iscpReadiness.readIscpFinalization
}], ['TA', {
  reconcileRegularSupervisor: ta.reconcileTaSupervisor,
  retryRegularInheritance: ta.retryTaInheritance,
  assignRegularSupervisorManually: ta.assignTaSupervisorManually,
  assignRegularSupervisorInTransaction: ta.assignTaSupervisorInTransaction,
  replaceRegularSupervisor: ta.replaceTaSupervisor,
  replaceRegularSupervisorInTransaction: ta.replaceTaSupervisorInTransaction,
  publishRegularSupervisorInTransaction: ta.publishTaSupervisorInTransaction,
  listRegularSupervisorCandidates: ta.listTaSupervisorCandidates,
  regularFinalizationRows: taReadiness.taFinalizationRows,
  readRegularFinalization: taReadiness.readTaFinalization
}]]);
function forStage(stage) {
  const service = stages.get(stage);
  if (!service) throw new TypeError('Unsupported continuation stage.');
  return service;
}
export function reconcileRegularSupervisor(tx, id, actorUserId, stage = 'ISCP') {
  return forStage(stage).reconcileRegularSupervisor(tx, id, actorUserId);
}
export function retryRegularInheritance(db, actorUserId, id, stage = 'ISCP') {
  return forStage(stage).retryRegularInheritance(db, actorUserId, id);
}
export function assignRegularSupervisorManually(db, actorUserId, id, input, stage = 'ISCP') {
  return forStage(stage).assignRegularSupervisorManually(db, actorUserId, id, input);
}
export function assignRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage = 'ISCP') {
  return forStage(stage).assignRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input);
}
export function replaceRegularSupervisor(db, actorUserId, id, input, stage = 'ISCP') {
  return forStage(stage).replaceRegularSupervisor(db, actorUserId, id, input);
}
export function replaceRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage = 'ISCP') {
  return forStage(stage).replaceRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input);
}
export function publishRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage = 'ISCP') {
  return forStage(stage).publishRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input);
}
export function listRegularSupervisorCandidates(db, actorUserId, id, candidateOptions, stage = 'ISCP') {
  return forStage(stage).listRegularSupervisorCandidates(db, actorUserId, id, candidateOptions);
}
export function regularFinalizationRows(filter, stage = 'ISCP') {
  return forStage(stage).regularFinalizationRows(filter);
}
export function readRegularFinalization(db, id, prodiId, stage = 'ISCP') {
  return forStage(stage).readRegularFinalization(db, id, prodiId);
}
