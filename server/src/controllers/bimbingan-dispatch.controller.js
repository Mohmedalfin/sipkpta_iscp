import * as kp from './bimbingan-kp.controller.js';
import * as iscp from './bimbingan-iscp.controller.js';
import * as ta from './bimbingan-ta.controller.js';
export const bimbinganUploadRateLimit = kp.bimbinganUploadRateLimit;
export const resolveStudentGuidanceStage = kp.resolveStudentGuidanceStage;
const controllers = new Map([['KP', kp], ['ISCP', iscp], ['TA', ta]]);
function dispatch(name, args = null) {
  const handlers = new Map([...controllers].map(([stage, controller]) => [stage, args ? controller[name](...args) : controller[name]]));
  return (request, response, next) => handlers.get(response.locals.bimbinganStage)(request, response, next);
}
export const studentContextController = dispatch('studentContextController');
export const listStudentController = dispatch('listStudentController');
export const createDraftController = dispatch('createDraftController');
export const detailStudentController = dispatch('detailStudentController');
export const updateDraftController = dispatch('updateDraftController');
export const historyStudentController = dispatch('historyStudentController');
export const progressController = dispatch('progressController');
export const supervisorSummaryController = dispatch('supervisorSummaryController');
export const listSupervisorController = dispatch('listSupervisorController');
export const detailSupervisorController = dispatch('detailSupervisorController');
export const decisionController = dispatch('decisionController');
export const bulkController = dispatch('bulkController');
export const submitController = (revision = false) => dispatch('submitController', [revision]);
export const attachmentController = actor => dispatch('attachmentController', [actor]);
