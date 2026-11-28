import { createRegularApplicationController, regularUploadLimit } from './shared/pengajuan-reguler-factory.controller.js';
import * as services from '../services/pengajuan-ta.service.js';
const controller = createRegularApplicationController({
  createRegularDraft: services.createTaDraft,
  getOwnRegular: services.getOwnTaApplication,
  getOwnRegularHistory: services.getOwnTaApplicationHistory,
  listOwnRegular: services.listOwnTaApplications,
  reviseRegularAdministration: services.reviseTaAdministration,
  submitRegular: services.submitTaApplication,
  updateRegularDraft: services.updateTaDraft,
  downloadRegularDocument: services.downloadTaDocument,
  reuseRegularDocument: services.reuseTaDocument,
  reviseRegularProposal: services.reviseTaProposal,
  uploadRegularDocument: services.uploadTaDocument
});
export const taUploadLimit = regularUploadLimit;
export const listOwnTaApplicationsController = controller.regularList;
export const createTaDraftController = controller.regularDraft;
export const getOwnTaApplicationController = controller.regularDetail;
export const getOwnTaApplicationHistoryController = controller.regularHistory;
export const updateTaDraftController = controller.regularUpdate;
export const submitTaApplicationController = controller.regularSubmit;
export const writeTaDocumentController = controller.regularDocument;
export const downloadTaDocumentController = controller.regularDownload;
export const reviseTaApplicationController = controller.regularRevision;
