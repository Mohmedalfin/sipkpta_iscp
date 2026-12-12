import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  createExtensionDraftController, downloadExtensionDocumentController, extensionUploadLimit,
  getExtensionEligibilityController, getExtensionRequirementsController, getOwnExtensionController,
  listOwnExtensionsController, submitExtensionController, updateExtensionDraftController, writeExtensionDocumentController,
  downloadOwnExtensionSheetController, reviseExtensionProposalController,
} from '../controllers/perpanjangan.controller.js';
import { getOwnExtensionReviewsController } from '../controllers/review-proposal.controller.js';

export function createPerpanjanganRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('MAHASISWA'));
  router.get('/eligibility', getExtensionEligibilityController(prisma));
  router.get('/requirements', getExtensionRequirementsController(prisma));
  router.get('/', listOwnExtensionsController(prisma));
  router.post('/', createExtensionDraftController(prisma));
  router.get('/:id', getOwnExtensionController(prisma));
  router.patch('/:id', updateExtensionDraftController(prisma));
  router.post('/:id/documents', extensionUploadLimit, writeExtensionDocumentController(prisma));
  router.get('/:id/documents/:documentId/file', downloadExtensionDocumentController(prisma));
  router.get('/:id/review-sheets/:documentId/file', downloadOwnExtensionSheetController(prisma));
  router.post('/:id/proposal/revision', extensionUploadLimit, reviseExtensionProposalController(prisma));
  router.get('/:id/review', getOwnExtensionReviewsController(prisma));
  router.post('/:id/submit', submitExtensionController(prisma));
  return router;
}
