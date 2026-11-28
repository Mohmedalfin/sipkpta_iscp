import { createCompletionController } from './shared/penyelesaian-tahap-factory.controller.js';
import * as service from '../services/penyelesaian-iscp.service.js';
import { ISCP_POLICY } from '../services/iscp-policy.service.js';
const controller = createCompletionController(service, ISCP_POLICY.stage);
export const listCompletionReadinessController = controller.listCompletionReadinessController;
export const getCompletionController = controller.getCompletionController;
export const getStageEligibilityController = controller.getStageEligibilityController;
export const approveCompletionController = controller.approveCompletionController;
export const approveCompletionBulkController = controller.approveCompletionBulkController;
