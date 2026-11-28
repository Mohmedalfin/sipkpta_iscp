import { ISCP_POLICY } from './iscp-policy.service.js';
import {
  createRegularDraft,
  listOwnRegular,
  getOwnRegular,
  getOwnRegularHistory,
  updateRegularDraft,
  submitRegular,
  reviseRegularAdministration,
} from './shared/pengajuan-reguler-core.service.js';
import {
  uploadRegularDocument,
  reuseRegularDocument,
  downloadRegularDocument,
  reviseRegularProposal,
} from './shared/pengajuan-reguler-documents.service.js';
import { getRegularEligibilityDetails } from './shared/pengajuan-reguler-context.service.js';
export function createIscpDraft(prisma, userId, input) {
  return createRegularDraft(prisma, userId, input, ISCP_POLICY.stage);
}
export function listOwnIscpApplications(prisma, userId, query) {
  return listOwnRegular(prisma, userId, query, ISCP_POLICY.stage);
}
export function getOwnIscpApplication(prisma, userId, applicationId) {
  return getOwnRegular(prisma, userId, applicationId, ISCP_POLICY.stage);
}
export function getOwnIscpApplicationHistory(prisma, userId, applicationId) {
  return getOwnRegularHistory(prisma, userId, applicationId, ISCP_POLICY.stage);
}
export function updateIscpDraft(prisma, userId, applicationId, input) {
  return updateRegularDraft(prisma, userId, applicationId, input, ISCP_POLICY.stage);
}
export function submitIscpApplication(prisma, userId, applicationId) {
  return submitRegular(prisma, userId, applicationId, ISCP_POLICY.stage);
}
export function reviseIscpAdministration(prisma, userId, applicationId, input) {
  return reviseRegularAdministration(prisma, userId, applicationId, input, ISCP_POLICY.stage);
}
export function uploadIscpDocument(prisma, userId, applicationId, documentCode, file) {
  return uploadRegularDocument(prisma, userId, applicationId, documentCode, file, ISCP_POLICY.stage);
}
export function reuseIscpDocument(prisma, userId, applicationId, documentCode, sourceDocumentId) {
  return reuseRegularDocument(prisma, userId, applicationId, documentCode, sourceDocumentId, ISCP_POLICY.stage);
}
export function downloadIscpDocument(prisma, userId, applicationId, documentId) {
  return downloadRegularDocument(prisma, userId, applicationId, documentId, ISCP_POLICY.stage);
}
export function reviseIscpProposal(prisma, userId, applicationId, input, file) {
  return reviseRegularProposal(prisma, userId, applicationId, input, file, ISCP_POLICY.stage);
}
export function getIscpEligibilityDetails(prisma, actor, base) {
  return getRegularEligibilityDetails(prisma, actor, base, ISCP_POLICY.stage);
}
