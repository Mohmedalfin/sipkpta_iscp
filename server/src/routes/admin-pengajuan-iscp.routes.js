import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  decideAdminIscpApplicationController,
  approveSelectedAdminIscpController,
  getAdminIscpApplicationController,
  downloadAdminIscpDocumentController,
  examineAdminIscpCategoryController,
  listAdminIscpApplicationsController,
} from '../controllers/admin-pengajuan-iscp.controller.js';
export function createAdminPengajuanIscpRoutes({
  prisma
}) {
  const router = Router();
  router.use((request, response, next) => {
    response.locals.applicationStage = 'ISCP';
    next();
  });
  router.use(authenticate(prisma), authorizeRoles('ADMIN_PRODI'));
  router.get('/', listAdminIscpApplicationsController);
  router.get('/:id', getAdminIscpApplicationController);
  router.get('/:id/dokumen/:dokumenId/file', downloadAdminIscpDocumentController);
  router.patch('/:id/pemeriksaan-berkas', examineAdminIscpCategoryController('BERKAS'));
  router.patch('/:id/pemeriksaan-nilai', examineAdminIscpCategoryController('NILAI'));
  router.post('/:id/keputusan', decideAdminIscpApplicationController);
  router.post('/acc-terpilih', approveSelectedAdminIscpController);
  return router;
}
