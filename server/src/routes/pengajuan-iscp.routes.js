import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { getOwnStageReviewsController } from '../controllers/review-proposal.controller.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  getOwnIscpApplicationController,
  writeIscpDocumentController,
  downloadIscpDocumentController,
  createIscpDraftController,
  getOwnIscpApplicationHistoryController,
  listOwnIscpApplicationsController,
  reviseIscpApplicationController,
  submitIscpApplicationController,
  updateIscpDraftController,
  iscpUploadLimit,
} from '../controllers/pengajuan-iscp.controller.js';
export function createPengajuanIscpRoutes({
  prisma
}) {
  const router = Router();
  router.use((request, response, next) => {
    response.locals.applicationStage = 'ISCP';
    next();
  });
  router.use(authenticate(prisma), authorizeRoles('MAHASISWA'));
  router.get('/', listOwnIscpApplicationsController);
  router.post('/', createIscpDraftController);
  router.get('/:id', getOwnIscpApplicationController);
  router.patch('/:id', updateIscpDraftController);
  router.post('/:id/dokumen', iscpUploadLimit, writeIscpDocumentController);
  router.get('/:id/dokumen/:docId/file', downloadIscpDocumentController);
  router.post('/:id/kirim', submitIscpApplicationController);
  router.post('/:id/revisi', iscpUploadLimit, reviseIscpApplicationController);
  router.get('/:id/riwayat', getOwnIscpApplicationHistoryController);
  router.get('/:id/review', getOwnStageReviewsController(prisma, 'ISCP'));
  return router;
}
