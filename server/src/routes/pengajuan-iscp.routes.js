import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorizeRoles.js';
import {
  iscpDetail, iscpDocument, iscpDownload, iscpDraft, iscpHistory, iscpList,
  iscpRevision, iscpSubmit, iscpUpdate, iscpUploadLimit,
} from '../controllers/pengajuan-iscp.controller.js';

export function createPengajuanIscpRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('MAHASISWA'));
  router.get('/', iscpList);
  router.post('/', iscpDraft);
  router.get('/:id', iscpDetail);
  router.patch('/:id', iscpUpdate);
  router.post('/:id/dokumen', iscpUploadLimit, iscpDocument);
  router.get('/:id/dokumen/:docId/file', iscpDownload);
  router.post('/:id/kirim', iscpSubmit);
  router.post('/:id/revisi', iscpUploadLimit, iscpRevision);
  router.get('/:id/riwayat', iscpHistory);
  return router;
}
