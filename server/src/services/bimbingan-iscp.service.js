import { ISCP_POLICY } from './iscp-policy.service.js';
import * as core from './bimbingan.service.js';
export function studentContext(prisma, userId, selectedApplicationId = null) {
  return core.studentContext(prisma, userId, selectedApplicationId, ISCP_POLICY.stage);
}
export function createDraft(prisma, userId, pengajuanId, input) {
  return core.createDraft(prisma, userId, pengajuanId, input, ISCP_POLICY.stage);
}
export function updateDraft(prisma, userId, pengajuanId, bimbinganId, input) {
  return core.updateDraft(prisma, userId, pengajuanId, bimbinganId, input, ISCP_POLICY.stage);
}
export function submit(prisma, userId, pengajuanId, bimbinganId, input, files = [], revision = false) {
  return core.submit(prisma, userId, pengajuanId, bimbinganId, input, files, revision, ISCP_POLICY.stage);
}
export function decision(prisma, userId, bimbinganId, input) {
  return core.decision(prisma, userId, bimbinganId, input, ISCP_POLICY.stage);
}
export function bulkValidate(prisma, userId, items) {
  return core.bulkValidate(prisma, userId, items, ISCP_POLICY.stage);
}
export function progress(prisma, userId, pengajuanId) {
  return core.progress(prisma, userId, pengajuanId, ISCP_POLICY.stage);
}
export function listStudent(prisma, userId, pengajuanId, query) {
  return core.listStudent(prisma, userId, pengajuanId, query, ISCP_POLICY.stage);
}
export function supervisorSummary(prisma, userId) {
  return core.supervisorSummary(prisma, userId, ISCP_POLICY.stage);
}
export function listSupervisor(prisma, userId, query) {
  return core.listSupervisor(prisma, userId, query, ISCP_POLICY.stage);
}
export function listSupervisorStudents(prisma, userId, query) {
  return core.listSupervisorStudents(prisma, userId, query, ISCP_POLICY.stage);
}
export function detailSupervisorStudent(prisma, userId, mahasiswaId) {
  return core.detailSupervisorStudent(prisma, userId, mahasiswaId, ISCP_POLICY.stage);
}
export function detailStudent(prisma, userId, pengajuanId, bimbinganId) {
  return core.detailStudent(prisma, userId, pengajuanId, bimbinganId, ISCP_POLICY.stage);
}
export function detailSupervisor(prisma, userId, bimbinganId) {
  return core.detailSupervisor(prisma, userId, bimbinganId, ISCP_POLICY.stage);
}
export function historyStudent(prisma, userId, pengajuanId, bimbinganId) {
  return core.historyStudent(prisma, userId, pengajuanId, bimbinganId, ISCP_POLICY.stage);
}
export function attachment(prisma, userId, bimbinganId, attachmentId, actor, pengajuanId = null) {
  return core.attachment(prisma, userId, bimbinganId, attachmentId, actor, pengajuanId, ISCP_POLICY.stage);
}
