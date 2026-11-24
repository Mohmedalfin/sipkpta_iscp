import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorizeRoles.js';
import {
  attachmentController, bulkController, decisionController,
  detailSupervisorController, listSupervisorController, supervisorSummaryController,
} from '../controllers/bimbingan.controller.js';

export function createBimbinganPembimbingRoutes({ prisma, stage = 'KP' }) {
  const router = Router();
  const prefix = stage === 'ISCP' ? '/bimbingan-iscp' : '/bimbingan';
  const auth = [authenticate(prisma), authorizeRoles('PEMBIMBING'), (_, response, next) => {
    response.locals.bimbinganStage = stage;
    next();
  }];
  router.get(prefix, ...auth, listSupervisorController);
  router.get(prefix + '/ringkasan', ...auth, supervisorSummaryController);
  router.post(prefix + '/bulk-validasi', ...auth, bulkController);
  router.get(prefix + '/:id/lampiran/:lampiranId/file', ...auth, attachmentController('supervisor'));
  router.get(prefix + '/:id', ...auth, detailSupervisorController);
  router.post(prefix + '/:id/keputusan', ...auth, decisionController);
  return router;
}
