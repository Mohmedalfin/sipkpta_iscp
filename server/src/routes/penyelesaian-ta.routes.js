import { createStageCompletionRoutes } from './shared/penyelesaian-tahap-factory.routes.js';
import * as controller from '../controllers/penyelesaian-ta.controller.js';
import { TA_POLICY } from '../services/ta-policy.service.js';
export function createStudentTaCompletionRoutes({
  prisma
}) {
  return createStageCompletionRoutes({
    prisma,
    stage: TA_POLICY.stage,
    controller,
    role: 'MAHASISWA'
  });
}
export function createSupervisorTaCompletionRoutes({
  prisma
}) {
  return createStageCompletionRoutes({
    prisma,
    stage: TA_POLICY.stage,
    controller,
    role: 'PEMBIMBING'
  });
}
