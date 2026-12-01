import { Router } from 'express';
import { iscpSupervisorAssign, iscpSupervisorCandidates, iscpSupervisorReplace, iscpSupervisorRetry,
  workspaceDetail, workspaceList, quotaPeriods, supervisorQuotas, supervisorQuotaSave, supervisorGuidance,
  supervisorDraftSave, supervisorDraftPublish,
  reviewerQuotas, reviewerQuotaSave, reviewerQuotaAssignments,
} from '../controllers/kaprodi-workspace.controller.js';
import {
  assignReviewerBulkController, assignApplicationReviewersController, deactivateReviewerAssignmentController,
  downloadApplicationProposalForReviewerController, listReviewerCandidatesController, replaceReviewerAssignmentController,
  listProcessSchedulesController, saveProcessScheduleController,
  saveReviewerDraftController, publishReviewerDraftsController,
} from '../controllers/penugasan-reviewer.controller.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import { SUPERVISOR_DISPOSITION } from '../services/konfigurasi-akademik.service.js';

export function createKaprodiWorkspaceRoutes({ prisma }) {
  const router = Router();
  const auth = [authenticate(prisma), authorizeRoles('KAPRODI')];
  const reviewer = '/akademik/penugasan-reviewer';
  router.get(reviewer, ...auth, workspaceList('reviewer'));
  router.get(reviewer + '/kandidat', ...auth, listReviewerCandidatesController(prisma, true));
  router.get(reviewer + '/kuota/:periodeId', ...auth, reviewerQuotas);
  router.get(reviewer + '/kuota/:periodeId/dosen/:dosenId/penugasan', ...auth, reviewerQuotaAssignments);
  router.put(reviewer + '/kuota/:periodeId/:dosenId', ...auth, reviewerQuotaSave);
  router.get(reviewer + '/jadwal', ...auth, listProcessSchedulesController(prisma));
  router.put(reviewer + '/jadwal/:periodeId', ...auth, saveProcessScheduleController(prisma));
  router.put(reviewer + '/:id/draf', ...auth, saveReviewerDraftController(prisma));
  router.post(reviewer + '/tetapkan', ...auth, publishReviewerDraftsController(prisma));
  router.get(reviewer + '/:pengajuanId', ...auth, workspaceDetail('reviewer'));
  router.get(reviewer + '/:id/dokumen/:dokumenId/file', ...auth, downloadApplicationProposalForReviewerController(prisma, true));
  router.post(reviewer + '/:id/reviewer', ...auth, assignApplicationReviewersController(prisma, true));
  router.post(reviewer + '/bulk', ...auth, assignReviewerBulkController(prisma, true));
  router.patch(reviewer + '/penugasan/:id', ...auth, deactivateReviewerAssignmentController(prisma, true));
  router.post(reviewer + '/penugasan/:id/ganti', ...auth, replaceReviewerAssignmentController(prisma, true));
  const supervisor = '/manajemen-pembimbing';
  router.get(supervisor + '/jadwal', ...auth, listProcessSchedulesController(prisma, SUPERVISOR_DISPOSITION));
  router.put(supervisor + '/jadwal/:periodeId', ...auth, saveProcessScheduleController(prisma, SUPERVISOR_DISPOSITION));
  router.put(supervisor + '/:pengajuanId/draf', ...auth, supervisorDraftSave);
  router.post(supervisor + '/tetapkan', ...auth, supervisorDraftPublish);
  router.get(supervisor + '/kuota', ...auth, quotaPeriods);
  router.get(supervisor + '/kuota/:periodeId', ...auth, supervisorQuotas);
  router.get(supervisor + '/kuota/:periodeId/dosen/:dosenId/bimbingan', ...auth, supervisorGuidance);
  router.put(supervisor + '/kuota/:periodeId/:dosenId', ...auth, supervisorQuotaSave);
  router.get(supervisor, ...auth, workspaceList('pembimbing'));
  router.get(supervisor + '/:pengajuanId', ...auth, workspaceDetail('pembimbing'));
  router.get(supervisor + '/:pengajuanId/kandidat', ...auth, iscpSupervisorCandidates);
  router.post(supervisor + '/:pengajuanId/tetapkan', ...auth, iscpSupervisorAssign);
  router.post(supervisor + '/:pengajuanId/ganti', ...auth, iscpSupervisorReplace);
  router.post(supervisor + '/:pengajuanId/wariskan-ulang', ...auth, iscpSupervisorRetry);
  return router;
}
