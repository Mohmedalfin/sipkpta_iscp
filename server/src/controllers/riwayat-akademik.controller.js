import { getAcademicHistory } from '../services/riwayat-akademik.service.js';

export function getAcademicHistoryController(prisma) {
  return async (request, response, next) => {
    try {
      response.set('Cache-Control', 'private, no-store');
      response.json({ success: true, data: await getAcademicHistory(prisma, request.auth.user.id) });
    } catch (error) {
      if (!Number.isInteger(error?.status) || typeof error.code !== 'string') return next(error);
      response.status(error.status).json({ success: false, error: { code: error.code, message: error.message } });
    }
  };
}
