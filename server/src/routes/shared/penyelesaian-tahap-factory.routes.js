import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';
export function createStageCompletionRoutes({
  prisma,
  stage,
  controller,
  role
}) {
  const router = Router();
  const auth = [authenticate(prisma), authorizeRoles(role)];
  const prefix = '/penyelesaian-' + stage.toLowerCase();
  if (role === 'PEMBIMBING') {
    router.get(prefix, ...auth, controller.listCompletionReadinessController);
    router.get(prefix + '/:pengajuanId', ...auth, controller.getCompletionController);
    router.post(prefix + '/acc-bulk', ...auth, controller.approveCompletionBulkController);
    router.post(prefix + '/:pengajuanId/acc', ...auth, controller.approveCompletionController);
  } else {
    router.get(prefix + '/:pengajuanId', ...auth, controller.getCompletionController);
    router.get('/kelayakan-' + stage.toLowerCase(), ...auth, controller.getStageEligibilityController);
  }
  return router;
}
