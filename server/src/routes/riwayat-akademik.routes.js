import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import { getAcademicHistoryController } from '../controllers/riwayat-akademik.controller.js';

export function createRiwayatAkademikRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('MAHASISWA'));
  router.get('/', getAcademicHistoryController(prisma));
  return router;
}
