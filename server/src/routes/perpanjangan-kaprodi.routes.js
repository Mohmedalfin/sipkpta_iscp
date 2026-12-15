import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  approveExtensionsBulkController, assignExtensionReviewersController, decideExtensionController, downloadKaprodiExtensionDocumentController,
  downloadKaprodiExtensionSheetController, examineExtensionDocumentController, getKaprodiExtensionController,
  listKaprodiExtensionsController,
} from '../controllers/perpanjangan.controller.js';

export function createKaprodiExtensionRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('KAPRODI'));
  router.get('/', listKaprodiExtensionsController(prisma));
  router.post('/decision/bulk', approveExtensionsBulkController(prisma));
  router.get('/:id', getKaprodiExtensionController(prisma));
  router.get('/:id/documents/:documentId/file', downloadKaprodiExtensionDocumentController(prisma));
  router.get('/:id/review-sheets/:documentId/file', downloadKaprodiExtensionSheetController(prisma));
  router.patch('/:id/documents/:documentId', examineExtensionDocumentController(prisma));
  router.post('/:id/reviewers', assignExtensionReviewersController(prisma));
  router.post('/:id/decision', decideExtensionController(prisma));
  return router;
}
