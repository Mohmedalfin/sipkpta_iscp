import { createStudentGuidanceRoutes } from './shared/bimbingan-mahasiswa-factory.routes.js';
import * as controller from '../controllers/bimbingan-dispatch.controller.js';

export function createBimbinganMahasiswaRoutes({ prisma }) {
  return createStudentGuidanceRoutes({ prisma, stage: 'KP', controller });
}
