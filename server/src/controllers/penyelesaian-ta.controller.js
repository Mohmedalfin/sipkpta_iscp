import { createCompletionController } from './shared/penyelesaian-tahap-factory.controller.js';
import * as service from '../services/penyelesaian-ta.service.js';
import { TA_POLICY } from '../services/ta-policy.service.js';
const controller = createCompletionController(service, TA_POLICY.stage);
export const listCompletionReadinessController = controller.listCompletionReadinessController;
export const getCompletionController = controller.getCompletionController;
export const getStageEligibilityController = controller.getStageEligibilityController;
export const approveCompletionController = controller.approveCompletionController;
export const approveCompletionBulkController = controller.approveCompletionBulkController;
