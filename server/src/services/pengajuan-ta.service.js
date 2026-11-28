import { TA_POLICY } from './ta-policy.service.js';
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
export function createTaDraft(prisma, userId, input) {
  return createRegularDraft(prisma, userId, input, TA_POLICY.stage);
}
export function listOwnTaApplications(prisma, userId, query) {
  return listOwnRegular(prisma, userId, query, TA_POLICY.stage);
}
export function getOwnTaApplication(prisma, userId, applicationId) {
  return getOwnRegular(prisma, userId, applicationId, TA_POLICY.stage);
}
export function getOwnTaApplicationHistory(prisma, userId, applicationId) {
  return getOwnRegularHistory(prisma, userId, applicationId, TA_POLICY.stage);
}
export function updateTaDraft(prisma, userId, applicationId, input) {
  return updateRegularDraft(prisma, userId, applicationId, input, TA_POLICY.stage);
}
export function submitTaApplication(prisma, userId, applicationId) {
  return submitRegular(prisma, userId, applicationId, TA_POLICY.stage);
}
export function reviseTaAdministration(prisma, userId, applicationId, input) {
  return reviseRegularAdministration(prisma, userId, applicationId, input, TA_POLICY.stage);
}
export function uploadTaDocument(prisma, userId, applicationId, documentCode, file) {
  return uploadRegularDocument(prisma, userId, applicationId, documentCode, file, TA_POLICY.stage);
}
export function reuseTaDocument(prisma, userId, applicationId, documentCode, sourceDocumentId) {
  return reuseRegularDocument(prisma, userId, applicationId, documentCode, sourceDocumentId, TA_POLICY.stage);
}
export function downloadTaDocument(prisma, userId, applicationId, documentId) {
  return downloadRegularDocument(prisma, userId, applicationId, documentId, TA_POLICY.stage);
}
export function reviseTaProposal(prisma, userId, applicationId, input, file) {
  return reviseRegularProposal(prisma, userId, applicationId, input, file, TA_POLICY.stage);
}
export function getTaEligibilityDetails(prisma, actor, base) {
  return getRegularEligibilityDetails(prisma, actor, base, TA_POLICY.stage);
}
