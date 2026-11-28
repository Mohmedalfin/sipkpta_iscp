import { createStageCompletionRoutes } from './shared/penyelesaian-tahap-factory.routes.js';
import * as controller from '../controllers/penyelesaian-iscp.controller.js';
import { ISCP_POLICY } from '../services/iscp-policy.service.js';
export function createStudentIscpCompletionRoutes({
  prisma
}) {
  return createStageCompletionRoutes({
    prisma,
    stage: ISCP_POLICY.stage,
    controller,
    role: 'MAHASISWA'
  });
}
export function createSupervisorIscpCompletionRoutes({
  prisma
}) {
  return createStageCompletionRoutes({
    prisma,
    stage: ISCP_POLICY.stage,
    controller,
    role: 'PEMBIMBING'
  });
}
