import { createAdminApplicationController } from './shared/admin-pengajuan-factory.controller.js';
import * as services from '../services/admin-pengajuan-iscp.service.js';
const controller = createAdminApplicationController({
  detailAdminRegular: services.getAdminIscpApplication,
  downloadAdminRegular: services.downloadAdminIscpDocument,
  listAdminRegular: services.listAdminIscpApplications,
  decideAdminRegular: services.decideAdminIscpApplication,
  examineAdminRegular: services.examineAdminIscpCategory,
  approveSelectedAdminRegular: services.approveSelectedAdminIscp
});
export const listAdminIscpApplicationsController = controller.listAdminRegularController;
export const getAdminIscpApplicationController = controller.detailAdminRegularController;
export const downloadAdminIscpDocumentController = controller.downloadAdminRegularController;
export const examineAdminIscpCategoryController = controller.examineAdminRegularController;
export const decideAdminIscpApplicationController = controller.decideAdminRegularController;
export const approveSelectedAdminIscpController = controller.approveSelectedAdminRegularController;
