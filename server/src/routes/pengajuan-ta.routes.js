import { Router } from 'express';
import { studentContextController } from '../controllers/bimbingan-ta.controller.js';
import { authenticate } from '../middlewares/authenticate.js';
import { getOwnStageReviewsController } from '../controllers/review-proposal.controller.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  getOwnTaApplicationController,
  writeTaDocumentController,
  downloadTaDocumentController,
  createTaDraftController,
  getOwnTaApplicationHistoryController,
  listOwnTaApplicationsController,
  reviseTaApplicationController,
  submitTaApplicationController,
  updateTaDraftController,
  taUploadLimit,
} from '../controllers/pengajuan-ta.controller.js';
export function createPengajuanTaRoutes({
  prisma
}) {
  const router = Router();
  router.use((request, response, next) => {
    response.locals.applicationStage = 'TA';
    next();
  });
  router.use(authenticate(prisma), authorizeRoles('MAHASISWA'));
  router.get('/', listOwnTaApplicationsController);
  router.post('/', createTaDraftController);
  router.get('/bimbingan/konteks', (request, response, next) => {
    response.locals.bimbinganStage = 'TA';
    next();
  }, studentContextController);
  router.get('/:id', getOwnTaApplicationController);
  router.patch('/:id', updateTaDraftController);
  router.post('/:id/dokumen', taUploadLimit, writeTaDocumentController);
  router.get('/:id/dokumen/:docId/file', downloadTaDocumentController);
  router.post('/:id/kirim', submitTaApplicationController);
  router.post('/:id/revisi', taUploadLimit, reviseTaApplicationController);
  router.get('/:id/riwayat', getOwnTaApplicationHistoryController);
  router.get('/:id/review', getOwnStageReviewsController(prisma, 'TA'));
  return router;
}
