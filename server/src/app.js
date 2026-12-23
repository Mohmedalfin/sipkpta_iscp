import { createStudentIscpCompletionRoutes, createSupervisorIscpCompletionRoutes } from './routes/penyelesaian-iscp.routes.js';
import { createStudentTaCompletionRoutes, createSupervisorTaCompletionRoutes } from './routes/penyelesaian-ta.routes.js';
import { createStudentIscpGuidanceRoutes, createSupervisorIscpGuidanceRoutes } from './routes/bimbingan-iscp.routes.js';
import { createSupervisorTaGuidanceRoutes } from './routes/bimbingan-ta.routes.js';
import { createAdminPengajuanTaRoutes } from './routes/admin-pengajuan-ta.routes.js';
import { createPengajuanTaRoutes } from './routes/pengajuan-ta.routes.js';
import express from 'express';
import cors from 'cors';
import { apiReference } from '@scalar/express-api-reference';
import { getPrisma } from './config/prisma.js';
import { createAuthRoutes } from './routes/auth.routes.js';
import { errorHandler, notFound } from './middlewares/error-handler.js';
import { createMailService } from './services/mail.service.js';
import { createMahasiswaRoutes } from './routes/mahasiswa.routes.js';
import { createDosenRoutes } from './routes/dosen.routes.js';
import { createDataDiriRoutes } from './routes/data-diri.routes.js';
import { createAdminDataDiriRoutes } from './routes/admin-data-diri.routes.js';
import { createPengajuanIscpRoutes } from './routes/pengajuan-iscp.routes.js';
import { createPengajuanKpRoutes } from './routes/pengajuan-kp.routes.js';
import { createAdminPengajuanIscpRoutes } from './routes/admin-pengajuan-iscp.routes.js';
import { createAdminPengajuanKpRoutes } from './routes/admin-pengajuan-kp.routes.js';
import { createKaprodiWorkspaceRoutes } from './routes/kaprodi-workspace.routes.js';
import { createPenugasanReviewerRoutes } from './routes/penugasan-reviewer.routes.js';
import { createReviewProposalRoutes } from './routes/review-proposal.routes.js';
import { createRealtimeRoutes } from './routes/realtime.routes.js';
import { createNotifikasiRoutes } from './routes/notifikasi.routes.js';
import { createFinalisasiKpRoutes } from './routes/finalisasi-kp.routes.js';
import { createBimbinganMahasiswaRoutes } from './routes/bimbingan-mahasiswa.routes.js';
import { createBimbinganPembimbingRoutes } from './routes/bimbingan-pembimbing.routes.js';
import { createStudentCompletionRoutes, createSupervisorCompletionRoutes } from './routes/penyelesaian-kp.routes.js';
import { createKonfigurasiAkademikRoutes } from './routes/konfigurasi-akademik.routes.js';
import { createPerpanjanganRoutes } from './routes/perpanjangan.routes.js';
import { createKaprodiExtensionRoutes } from './routes/perpanjangan-kaprodi.routes.js';
import { createAccountManagementRoutes } from './routes/manajemen-akun.routes.js';
import { createKetersediaanAkademikRoutes } from './routes/ketersediaan-akademik.routes.js';
import { openapiSpecification } from './config/swagger.js';
import { createRiwayatAkademikRoutes } from './routes/riwayat-akademik.routes.js';

function allowedClientOrigins() {
  const configured = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origins = new Set(configured);
  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
  }
  return origins;
}

export function createApp({ prisma = getPrisma(), mailService = createMailService() } = {}) {
  const app = express();
  app.locals.prisma = prisma;
  const clientOrigins = allowedClientOrigins();

  app.disable('x-powered-by');
  app.use(cors({
    origin(origin, callback) {
      callback(null, !origin || clientOrigins.has(origin));
    },
  }));
  app.use(express.json({ limit: '16kb' }));

  // Endpoint OpenAPI JSON
  app.get(['/openapi.json', '/api/openapi.json'], (_request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.json(openapiSpecification);
  });

  // Scalar API Reference Documentation
  const docsMiddleware = apiReference({
    theme: 'purple',
    spec: {
      content: openapiSpecification,
    },
  });
  app.use('/docs', docsMiddleware);
  app.use('/api/docs', docsMiddleware);

  app.use('/api/auth', createAuthRoutes({ prisma, mailService }));
  app.use('/api/master/mahasiswa', createMahasiswaRoutes({ prisma }));
  app.use('/api/master/dosen', createDosenRoutes({ prisma }));
  app.use('/api/mahasiswa/pengajuan-iscp', createPengajuanIscpRoutes({ prisma }));
  app.use('/api/mahasiswa/pengajuan-ta', createPengajuanTaRoutes({ prisma }));
  app.use('/api/mahasiswa/perpanjangan', createPerpanjanganRoutes({ prisma }));
  app.use('/api/mahasiswa/riwayat', createRiwayatAkademikRoutes({ prisma }));
  app.use('/api/mahasiswa/pengajuan-iscp', createStudentIscpGuidanceRoutes({ prisma }));
  app.use('/api/mahasiswa', createStudentCompletionRoutes({ prisma }));
  app.use('/api/mahasiswa', createStudentIscpCompletionRoutes({ prisma }));
  app.use('/api/mahasiswa', createStudentTaCompletionRoutes({ prisma }));
  app.use('/api/mahasiswa', createDataDiriRoutes({ prisma }));
  app.use('/api/admin-prodi/verifikasi-data-diri', createAdminDataDiriRoutes({ prisma }));
  app.use('/api/pengajuan', createPengajuanKpRoutes({ prisma }));
  app.use('/api/pengajuan', createBimbinganMahasiswaRoutes({ prisma }));
  app.use('/api/pembimbing', createSupervisorCompletionRoutes({ prisma }));
  app.use('/api/pembimbing', createSupervisorIscpCompletionRoutes({ prisma }));
  app.use('/api/pembimbing', createSupervisorTaCompletionRoutes({ prisma }));
  app.use('/api/pembimbing', createBimbinganPembimbingRoutes({ prisma }));
  app.use('/api/pembimbing', createSupervisorIscpGuidanceRoutes({ prisma }));
  app.use('/api/pembimbing', createSupervisorTaGuidanceRoutes({ prisma }));
  app.use('/api/admin-prodi/pengajuan-iscp', createAdminPengajuanIscpRoutes({ prisma }));
  app.use('/api/admin-prodi/pengajuan-ta', createAdminPengajuanTaRoutes({ prisma }));
  app.use('/api/admin-prodi/pengajuan', createAdminPengajuanKpRoutes({ prisma }));
  app.use('/api/admin-prodi/konfigurasi', createKonfigurasiAkademikRoutes({ prisma }));
  app.use('/api/admin-prodi', createAccountManagementRoutes({ prisma }));
  app.use('/api/konfigurasi/akademik', createKetersediaanAkademikRoutes({ prisma }));
  app.use('/api/kaprodi/perpanjangan', createKaprodiExtensionRoutes({ prisma }));
  app.use('/api/kaprodi', createKaprodiWorkspaceRoutes({ prisma }));
  app.use('/api/kaprodi', createPenugasanReviewerRoutes({ prisma }));
  app.use('/api/kaprodi', createFinalisasiKpRoutes({ prisma }));
  app.use('/api/reviewer', createReviewProposalRoutes({ prisma }));
  app.use('/api/realtime', createRealtimeRoutes({ prisma }));
  app.use('/api/notifikasi', createNotifikasiRoutes({ prisma }));
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp();
