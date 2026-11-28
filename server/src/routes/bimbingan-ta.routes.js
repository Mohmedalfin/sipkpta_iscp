import { createSupervisorGuidanceRoutes } from './shared/bimbingan-pembimbing-factory.routes.js';
import * as controller from '../controllers/bimbingan-ta.controller.js';
import { TA_POLICY } from '../services/ta-policy.service.js';
export function createSupervisorTaGuidanceRoutes({
  prisma
}) {
  return createSupervisorGuidanceRoutes({
    prisma,
    stage: TA_POLICY.stage,
    controller
  });
}
