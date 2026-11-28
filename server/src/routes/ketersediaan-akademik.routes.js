import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import { getAcademicAvailabilityController, listDispositionScheduleNoticesController } from '../controllers/konfigurasi-akademik.controller.js';

export function createKetersediaanAkademikRoutes({ prisma }) {
  const router = Router();
  router.get('/jadwal-disposisi-pembimbing', authenticate(prisma),
    authorizeRoles('MAHASISWA', 'PEMBIMBING', 'REVIEWER', 'KAPRODI'),
    listDispositionScheduleNoticesController(prisma));
  router.use(authenticate(prisma), authorizeRoles('MAHASISWA', 'ADMIN_PRODI', 'KAPRODI', 'REVIEWER'));
  router.get('/ketersediaan', getAcademicAvailabilityController(prisma));
  return router;
}
