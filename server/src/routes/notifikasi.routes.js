import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import {
  countUnreadNotifikasiController, listNotifikasiController,
  markAllNotifikasiReadController, markNotifikasiReadController,
} from '../controllers/notifikasi.controller.js';

export function createNotifikasiRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma));
  router.get('/', listNotifikasiController(prisma));
  router.get('/belum-dibaca/count', countUnreadNotifikasiController(prisma));
  router.patch('/dibaca-semua', markAllNotifikasiReadController(prisma));
  router.patch('/:id/dibaca', markNotifikasiReadController(prisma));
  return router;
}
