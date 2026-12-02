import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  decideAdminTaApplicationController,
  approveSelectedAdminTaController,
  getAdminTaApplicationController,
  downloadAdminTaDocumentController,
  examineAdminTaCategoryController,
  listAdminTaApplicationsController,
} from '../controllers/admin-pengajuan-ta.controller.js';
export function createAdminPengajuanTaRoutes({
  prisma
}) {
  const router = Router();
  router.use((request, response, next) => {
    response.locals.applicationStage = 'TA';
    next();
  });
  router.use(authenticate(prisma), authorizeRoles('ADMIN_PRODI'));
  router.get('/', listAdminTaApplicationsController);
  router.get('/:id', getAdminTaApplicationController);
  router.get('/:id/dokumen/:dokumenId/file', downloadAdminTaDocumentController);
  router.patch('/:id/pemeriksaan-berkas', examineAdminTaCategoryController('BERKAS'));
  router.patch('/:id/pemeriksaan-nilai', examineAdminTaCategoryController('NILAI'));
  router.post('/:id/keputusan', decideAdminTaApplicationController);
  router.post('/acc-terpilih', approveSelectedAdminTaController);
  return router;
}
