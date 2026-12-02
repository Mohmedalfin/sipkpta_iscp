import { ISCP_POLICY } from './iscp-policy.service.js';
import { examineAdminRegular, decideAdminRegular, approveSelectedAdminRegular } from './shared/admin-pengajuan-core.service.js';
import { listAdminRegular, detailAdminRegular, downloadAdminRegular } from './shared/admin-pengajuan-query.service.js';
export function examineAdminIscpCategory(prisma, input) {
  return examineAdminRegular(prisma, input, ISCP_POLICY.stage);
}
export function decideAdminIscpApplication(prisma, input) {
  return decideAdminRegular(prisma, input, ISCP_POLICY.stage);
}
export function approveSelectedAdminIscp(prisma, input) {
  return approveSelectedAdminRegular(prisma, input, ISCP_POLICY.stage);
}
export function listAdminIscpApplications(prisma, query) {
  return listAdminRegular(prisma, query, ISCP_POLICY.stage);
}
export function getAdminIscpApplication(prisma, applicationId) {
  return detailAdminRegular(prisma, applicationId, ISCP_POLICY.stage);
}
export function downloadAdminIscpDocument(prisma, applicationId, documentId) {
  return downloadAdminRegular(prisma, applicationId, documentId, ISCP_POLICY.stage);
}
