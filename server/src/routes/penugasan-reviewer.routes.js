import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  assignReviewerBulkController, assignApplicationReviewersController,
  deactivateReviewerAssignmentController, downloadApplicationProposalForReviewerController,
  getApplicationForReviewerController, listApplicationsForReviewerController,
  listApplicationReviewersController, listReviewerAssignmentsController,
  listReviewerCandidatesController, replaceReviewerAssignmentController,
} from '../controllers/penugasan-reviewer.controller.js';

export function createPenugasanReviewerRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('KAPRODI'));
  router.get('/pengajuan', listApplicationsForReviewerController(prisma));
  router.get('/pengajuan/:id', getApplicationForReviewerController(prisma));
  router.get('/pengajuan/:id/dokumen/:dokumenId/file', downloadApplicationProposalForReviewerController(prisma));
  router.get('/pengajuan/:id/reviewer', listApplicationReviewersController(prisma));
  router.post('/pengajuan/:id/reviewer', assignApplicationReviewersController(prisma));
  router.get('/kandidat-reviewer', listReviewerCandidatesController(prisma));
  router.get('/penugasan-reviewer', listReviewerAssignmentsController(prisma));
  router.post('/penugasan-reviewer/bulk', assignReviewerBulkController(prisma));
  router.patch('/penugasan-reviewer/:id', deactivateReviewerAssignmentController(prisma));
  router.post('/penugasan-reviewer/:id/ganti', replaceReviewerAssignmentController(prisma));
  return router;
}
