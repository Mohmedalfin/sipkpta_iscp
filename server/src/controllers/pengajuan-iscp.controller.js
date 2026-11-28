import { createRegularApplicationController, regularUploadLimit } from './shared/pengajuan-reguler-factory.controller.js';
import * as services from '../services/pengajuan-iscp.service.js';
const controller = createRegularApplicationController({
  createRegularDraft: services.createIscpDraft,
  getOwnRegular: services.getOwnIscpApplication,
  getOwnRegularHistory: services.getOwnIscpApplicationHistory,
  listOwnRegular: services.listOwnIscpApplications,
  reviseRegularAdministration: services.reviseIscpAdministration,
  submitRegular: services.submitIscpApplication,
  updateRegularDraft: services.updateIscpDraft,
  downloadRegularDocument: services.downloadIscpDocument,
  reuseRegularDocument: services.reuseIscpDocument,
  reviseRegularProposal: services.reviseIscpProposal,
  uploadRegularDocument: services.uploadIscpDocument
});
export const iscpUploadLimit = regularUploadLimit;
export const listOwnIscpApplicationsController = controller.regularList;
export const createIscpDraftController = controller.regularDraft;
export const getOwnIscpApplicationController = controller.regularDetail;
export const getOwnIscpApplicationHistoryController = controller.regularHistory;
export const updateIscpDraftController = controller.regularUpdate;
export const submitIscpApplicationController = controller.regularSubmit;
export const writeIscpDocumentController = controller.regularDocument;
export const downloadIscpDocumentController = controller.regularDownload;
export const reviseIscpApplicationController = controller.regularRevision;
