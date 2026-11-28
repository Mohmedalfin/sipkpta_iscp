import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  approveCompletionBulkController, approveCompletionController, getCompletionController, listCompletionReadinessController,
} from '../controllers/penyelesaian-kp.controller.js';

export function createSupervisorCompletionRoutes({ prisma }) {
  const router = Router();
  const auth = [authenticate(prisma), authorizeRoles('PEMBIMBING')];
  const path = '/penyelesaian-kp';
  router.get(path, ...auth, listCompletionReadinessController('KP'));
  router.get(path + '/:pengajuanId', ...auth, getCompletionController('KP'));
  router.post(path + '/acc-bulk', ...auth, approveCompletionBulkController('KP'));
  router.post(path + '/:pengajuanId/acc', ...auth, approveCompletionController('KP'));
  return router;
}

export function createStudentCompletionRoutes({ prisma }) {
  const router = Router();
  const auth = [authenticate(prisma), authorizeRoles('MAHASISWA')];
  router.get('/penyelesaian-kp/:pengajuanId', ...auth, getCompletionController('KP'));
  return router;
}
