import { Router } from 'express';
import { iscpSupervisorAssign, iscpSupervisorCandidates, iscpSupervisorReplace, iscpSupervisorRetry,
  workspaceDetail, workspaceList, quotaPeriods, supervisorQuotas, supervisorQuotaSave,
  supervisorDraftSave, supervisorDraftPublish,
} from '../controllers/kaprodi-workspace.controller.js';
import {
  assignKpReviewerBulkController, assignKpReviewersController, deactivateKpReviewerController,
  downloadKpForReviewerController, listReviewerCandidatesController, replaceKpReviewerController,
  listProcessSchedulesController, saveProcessScheduleController,
  saveReviewerDraftController, publishReviewerDraftsController,
} from '../controllers/penugasan-reviewer-kp.controller.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorizeRoles.js';
import { SUPERVISOR_DISPOSITION } from '../services/konfigurasi-akademik.service.js';

export function createKaprodiWorkspaceRoutes({ prisma }) {
  const router = Router();
  const auth = [authenticate(prisma), authorizeRoles('KAPRODI')];
  const reviewer = '/akademik/penugasan-reviewer';
  router.get(reviewer, ...auth, workspaceList('reviewer'));
  router.get(reviewer + '/kandidat', ...auth, listReviewerCandidatesController(prisma, true));
  router.get(reviewer + '/jadwal', ...auth, listProcessSchedulesController(prisma));
  router.put(reviewer + '/jadwal/:periodeId', ...auth, saveProcessScheduleController(prisma));
  router.put(reviewer + '/:id/draf', ...auth, saveReviewerDraftController(prisma));
  router.post(reviewer + '/tetapkan', ...auth, publishReviewerDraftsController(prisma));
  router.get(reviewer + '/:pengajuanId', ...auth, workspaceDetail('reviewer'));
  router.get(reviewer + '/:id/dokumen/:dokumenId/file', ...auth, downloadKpForReviewerController(prisma, true));
  router.post(reviewer + '/:id/reviewer', ...auth, assignKpReviewersController(prisma, true));
  router.post(reviewer + '/bulk', ...auth, assignKpReviewerBulkController(prisma, true));
  router.patch(reviewer + '/penugasan/:id', ...auth, deactivateKpReviewerController(prisma, true));
  router.post(reviewer + '/penugasan/:id/ganti', ...auth, replaceKpReviewerController(prisma, true));
  const supervisor = '/manajemen-pembimbing';
  router.get(supervisor + '/jadwal', ...auth, listProcessSchedulesController(prisma, SUPERVISOR_DISPOSITION));
  router.put(supervisor + '/jadwal/:periodeId', ...auth, saveProcessScheduleController(prisma, SUPERVISOR_DISPOSITION));
  router.put(supervisor + '/:pengajuanId/draf', ...auth, supervisorDraftSave);
  router.post(supervisor + '/tetapkan', ...auth, supervisorDraftPublish);
  router.get(supervisor + '/kuota', ...auth, quotaPeriods);
  router.get(supervisor + '/kuota/:periodeId', ...auth, supervisorQuotas);
  router.put(supervisor + '/kuota/:periodeId/:dosenId', ...auth, supervisorQuotaSave);
  router.get(supervisor, ...auth, workspaceList('pembimbing'));
  router.get(supervisor + '/:pengajuanId', ...auth, workspaceDetail('pembimbing'));
  router.get(supervisor + '/:pengajuanId/kandidat', ...auth, iscpSupervisorCandidates);
  router.post(supervisor + '/:pengajuanId/tetapkan', ...auth, iscpSupervisorAssign);
  router.post(supervisor + '/:pengajuanId/ganti', ...auth, iscpSupervisorReplace);
  router.post(supervisor + '/:pengajuanId/wariskan-ulang', ...auth, iscpSupervisorRetry);
  return router;
}
