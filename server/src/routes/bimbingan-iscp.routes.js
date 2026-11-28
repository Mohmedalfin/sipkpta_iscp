import { createStudentGuidanceRoutes } from './shared/bimbingan-mahasiswa-factory.routes.js';
import { createSupervisorGuidanceRoutes } from './shared/bimbingan-pembimbing-factory.routes.js';
import * as controller from '../controllers/bimbingan-iscp.controller.js';
import { ISCP_POLICY } from '../services/iscp-policy.service.js';
export function createStudentIscpGuidanceRoutes({
  prisma
}) {
  return createStudentGuidanceRoutes({
    prisma,
    stage: ISCP_POLICY.stage,
    controller
  });
}
export function createSupervisorIscpGuidanceRoutes({
  prisma
}) {
  return createSupervisorGuidanceRoutes({
    prisma,
    stage: ISCP_POLICY.stage,
    controller
  });
}
