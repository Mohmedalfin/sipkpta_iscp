import { createSupervisorGuidanceRoutes } from './shared/bimbingan-pembimbing-factory.routes.js';
import * as controller from '../controllers/bimbingan-kp.controller.js';

export function createBimbinganPembimbingRoutes({ prisma }) {
  return createSupervisorGuidanceRoutes({ prisma, stage: 'KP', controller });
}
