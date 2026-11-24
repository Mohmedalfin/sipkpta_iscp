import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorizeRoles.js';
import {
  decideAdminIscpController, detailAdminIscpController, downloadAdminIscpController,
  examineAdminIscpController, listAdminIscpController,
} from '../controllers/admin-pengajuan-iscp.controller.js';

export function createAdminPengajuanIscpRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('ADMIN_PRODI'));
  router.get('/', listAdminIscpController);
  router.get('/:id', detailAdminIscpController);
  router.get('/:id/dokumen/:dokumenId/file', downloadAdminIscpController);
  router.patch('/:id/pemeriksaan-berkas', examineAdminIscpController('BERKAS'));
  router.patch('/:id/pemeriksaan-nilai', examineAdminIscpController('NILAI'));
  router.post('/:id/keputusan', decideAdminIscpController);
  return router;
}
