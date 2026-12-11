import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  createPeriodController, getPeriodController, listPeriodsController, setPeriodActiveController, updatePeriodController,
  createScheduleController, getScheduleController, listSchedulesController, setScheduleActiveController, updateScheduleController,
  listStagesController, getStageController, listDocumentTypesController, createDocumentTypeController, updateDocumentTypeController,
  listRequirementsController, createRequirementController, updateRequirementController,
  updateStageExtensionLimitController,
  listKurikulumController, getKurikulumController, createKurikulumController, updateKurikulumController,
} from '../controllers/konfigurasi-akademik.controller.js';

import {
  createCompletionRuleController, getCompletionRuleController, listCompletionRulesController, updateCompletionRuleController,
} from '../controllers/penyelesaian-kp.controller.js';

export function createKonfigurasiAkademikRoutes({ prisma }) {
  const router = Router();
  router.use(authenticate(prisma), authorizeRoles('ADMIN_PRODI'));
  router.get('/periode-akademik', listPeriodsController(prisma));
  router.post('/periode-akademik', createPeriodController(prisma));
  router.get('/periode-akademik/:id', getPeriodController(prisma));
  router.patch('/periode-akademik/:id', updatePeriodController(prisma));
  router.post('/periode-akademik/:id/aktivasi', setPeriodActiveController(prisma, true));
  router.post('/periode-akademik/:id/nonaktivasi', setPeriodActiveController(prisma, false));
  router.get('/jadwal-proses', listSchedulesController(prisma));
  router.post('/jadwal-proses', createScheduleController(prisma));
  router.get('/jadwal-proses/:id', getScheduleController(prisma));
  router.patch('/jadwal-proses/:id', updateScheduleController(prisma));
  router.post('/jadwal-proses/:id/aktivasi', setScheduleActiveController(prisma, true));
  router.post('/jadwal-proses/:id/nonaktivasi', setScheduleActiveController(prisma, false));
  router.get('/tahap-akademik', listStagesController(prisma));
  router.get('/tahap-akademik/:id', getStageController(prisma));
  router.patch('/tahap-akademik/:id', updateStageExtensionLimitController(prisma));
  router.get('/jenis-dokumen', listDocumentTypesController(prisma));
  router.post('/jenis-dokumen', createDocumentTypeController(prisma));
  router.patch('/jenis-dokumen/:id', updateDocumentTypeController(prisma));
  router.get('/persyaratan-pengajuan', listRequirementsController(prisma));
  router.post('/persyaratan-pengajuan', createRequirementController(prisma));
  router.patch('/persyaratan-pengajuan/:id', updateRequirementController(prisma));
  router.get('/kurikulum', listKurikulumController(prisma));
  router.post('/kurikulum', createKurikulumController(prisma));
  router.get('/kurikulum/:id', getKurikulumController(prisma));
  router.patch('/kurikulum/:id', updateKurikulumController(prisma));
  router.get('/aturan-penyelesaian', listCompletionRulesController);
  router.post('/aturan-penyelesaian', createCompletionRuleController);
  router.get('/aturan-penyelesaian/:id', getCompletionRuleController);
  router.patch('/aturan-penyelesaian/:id', updateCompletionRuleController);
  return router;
}
