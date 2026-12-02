import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  approveAllAdminKpController, approveSelectedAdminKpController, decideAdminKpApplicationController, downloadAdminKpDocumentController,
  examineAdminKpCategoryController, getAdminKpApplicationController, listAdminKpApplicationsController,
} from '../controllers/admin-pengajuan-kp.controller.js';

export function createAdminPengajuanKpRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('ADMIN_PRODI'));
  router.get('/', listAdminKpApplicationsController(prisma));
  router.get('/:id', getAdminKpApplicationController(prisma));
  router.get('/:id/dokumen/:dokumenId/file', downloadAdminKpDocumentController(prisma));
  router.patch('/:id/pemeriksaan-berkas', examineAdminKpCategoryController(prisma, 'BERKAS'));
  router.patch('/:id/pemeriksaan-nilai', examineAdminKpCategoryController(prisma, 'NILAI'));
  router.post('/:id/keputusan', decideAdminKpApplicationController(prisma));
  router.post('/:id/acc-lengkap', approveAllAdminKpController(prisma));
  router.post('/acc-terpilih', approveSelectedAdminKpController(prisma));
  return router;
}
