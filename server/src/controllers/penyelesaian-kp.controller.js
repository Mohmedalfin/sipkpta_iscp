import { createCompletionController } from './shared/penyelesaian-tahap-factory.controller.js';
import { getKpCompletion, approveKpCompletion } from '../services/penyelesaian-kp.service.js';
import { listKpReadiness } from '../services/penyelesaian-kp-readiness.service.js';
export { listCompletionRulesController, getCompletionRuleController, createCompletionRuleController, updateCompletionRuleController } from './shared/penyelesaian-tahap-factory.controller.js';

const controller = createCompletionController({ listReadiness: listKpReadiness, getCompletion: getKpCompletion, approveCompletion: approveKpCompletion }, 'KP');
export const listCompletionReadinessController = () => controller.listCompletionReadinessController;
export const getCompletionController = () => controller.getCompletionController;
export const approveCompletionController = () => controller.approveCompletionController;
export const approveCompletionBulkController = () => controller.approveCompletionBulkController;
