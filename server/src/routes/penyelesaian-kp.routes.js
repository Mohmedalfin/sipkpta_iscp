import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorizeRoles.js';
import {
  completeBulk, completeIndividual, completionDetail, completionList, iscpPrerequisite, taPrerequisite,
} from '../controllers/penyelesaian-kp.controller.js';

export function createSupervisorCompletionRoutes({ prisma }) {
  const router = Router();
  const auth = [authenticate(prisma), authorizeRoles('PEMBIMBING')];
  for (const stage of ['KP', 'ISCP']) {
    const path = '/penyelesaian-' + stage.toLowerCase();
    router.get(path, ...auth, completionList(stage));
    router.get(path + '/:pengajuanId', ...auth, completionDetail(stage));
    router.post(path + '/acc-bulk', ...auth, completeBulk(stage));
    router.post(path + '/:pengajuanId/acc', ...auth, completeIndividual(stage));
  }
  return router;
}

export function createStudentCompletionRoutes({ prisma }) {
  const router = Router();
  const auth = [authenticate(prisma), authorizeRoles('MAHASISWA')];
  router.get('/penyelesaian-kp/:pengajuanId', ...auth, completionDetail('KP'));
  router.get('/penyelesaian-iscp/:pengajuanId', ...auth, completionDetail('ISCP'));
  router.get('/kelayakan-ta', ...auth, taPrerequisite);
  router.get('/kelayakan-iscp', ...auth, iscpPrerequisite);
  return router;
}
