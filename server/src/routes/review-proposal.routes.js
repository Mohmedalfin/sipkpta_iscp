import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  markReviewerProposalsLayakBulkController, downloadReviewerProposalController,
  downloadReviewerProposalZipController, getReviewerHistoryController,
  getReviewerTaskController, listReviewerTasksController,
  submitReviewerReviewController, downloadReviewerSheetController,
} from '../controllers/review-proposal.controller.js';
import {
  downloadHistoryProposalController, downloadHistorySheetController,
  getReviewHistoryDetailController, listReviewHistoryController,
} from '../controllers/riwayat-review.controller.js';

export function createReviewProposalRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('REVIEWER'));
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'private, no-store');
    next();
  });
  router.get('/pengajuan', listReviewerTasksController(prisma));
  router.get('/pengajuan/:id', getReviewerTaskController(prisma));
  router.get('/pengajuan/:id/proposal/file', downloadReviewerProposalController(prisma));
  router.get('/pengajuan/:id/riwayat', getReviewerHistoryController(prisma));
  router.get('/pengajuan/:id/review-sheets/:sheetId/file', downloadReviewerSheetController(prisma));
  router.post('/pengajuan/:id/review', submitReviewerReviewController(prisma));
  router.post('/review/bulk-layak', markReviewerProposalsLayakBulkController(prisma));
  router.post('/proposal/download-bulk', downloadReviewerProposalZipController(prisma));
  router.get('/riwayat', listReviewHistoryController(prisma));
  router.get('/riwayat/:id', getReviewHistoryDetailController(prisma));
  router.get('/riwayat/:id/proposal/:proposalId/file', downloadHistoryProposalController(prisma));
  router.get('/riwayat/:id/review-sheets/:sheetId/file', downloadHistorySheetController(prisma));
  return router;
}
