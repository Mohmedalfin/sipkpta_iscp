import { TA_POLICY } from './ta-policy.service.js';
import { examineAdminRegular, decideAdminRegular, approveSelectedAdminRegular } from './shared/admin-pengajuan-core.service.js';
import { listAdminRegular, detailAdminRegular, downloadAdminRegular } from './shared/admin-pengajuan-query.service.js';
export function examineAdminTaCategory(prisma, input) {
  return examineAdminRegular(prisma, input, TA_POLICY.stage);
}
export function decideAdminTaApplication(prisma, input) {
  return decideAdminRegular(prisma, input, TA_POLICY.stage);
}
export function approveSelectedAdminTa(prisma, input) {
  return approveSelectedAdminRegular(prisma, input, TA_POLICY.stage);
}
export function listAdminTaApplications(prisma, query) {
  return listAdminRegular(prisma, query, TA_POLICY.stage);
}
export function getAdminTaApplication(prisma, applicationId) {
  return detailAdminRegular(prisma, applicationId, TA_POLICY.stage);
}
export function downloadAdminTaDocument(prisma, applicationId, documentId) {
  return downloadAdminRegular(prisma, applicationId, documentId, TA_POLICY.stage);
}
