import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizeRoles } from '../../middlewares/authorize-roles.js';
export function createSupervisorGuidanceRoutes({
  prisma,
  stage = 'KP',
  controller
}) {
  const {
    attachmentController,
    bulkController,
    decisionController,
    detailSupervisorController,
    detailSupervisorStudentController,
    listSupervisorController,
    listSupervisorStudentsController,
    supervisorSummaryController
  } = controller;
  const router = Router();
  const prefix = stage === 'KP' ? '/bimbingan' : '/bimbingan-' + stage.toLowerCase();
  const auth = [authenticate(prisma), authorizeRoles('PEMBIMBING'), (_, response, next) => {
    response.locals.bimbinganStage = stage;
    next();
  }];
  router.get(prefix, ...auth, listSupervisorController);
  router.get(prefix + '/ringkasan', ...auth, supervisorSummaryController);
  router.get(prefix + '/mahasiswa', ...auth, listSupervisorStudentsController);
  router.get(prefix + '/mahasiswa/:mahasiswaId', ...auth, detailSupervisorStudentController);
  router.post(prefix + '/bulk-validasi', ...auth, bulkController);
  router.get(prefix + '/:id/lampiran/:lampiranId/file', ...auth, attachmentController('supervisor'));
  router.get(prefix + '/:id', ...auth, detailSupervisorController);
  router.post(prefix + '/:id/keputusan', ...auth, decisionController);
  return router;
}
