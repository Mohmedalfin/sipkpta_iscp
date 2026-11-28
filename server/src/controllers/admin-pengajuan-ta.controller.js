import { createAdminApplicationController } from './shared/admin-pengajuan-factory.controller.js';
import * as services from '../services/admin-pengajuan-ta.service.js';
const controller = createAdminApplicationController({
  detailAdminRegular: services.getAdminTaApplication,
  downloadAdminRegular: services.downloadAdminTaDocument,
  listAdminRegular: services.listAdminTaApplications,
  decideAdminRegular: services.decideAdminTaApplication,
  examineAdminRegular: services.examineAdminTaCategory
});
export const listAdminTaApplicationsController = controller.listAdminRegularController;
export const getAdminTaApplicationController = controller.detailAdminRegularController;
export const downloadAdminTaDocumentController = controller.downloadAdminRegularController;
export const examineAdminTaCategoryController = controller.examineAdminRegularController;
export const decideAdminTaApplicationController = controller.decideAdminRegularController;
