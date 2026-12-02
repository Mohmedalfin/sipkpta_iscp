import { apiErrorMessage } from './apiError.js';
import { createStudentApplicationApi } from './studentApplicationApi.js';

export const taApplicationApi = createStudentApplicationApi({
  basePath: '/api/mahasiswa/pengajuan-ta',
  eligibilityPath: '/api/mahasiswa/kelayakan-ta',
});

export function pengajuanTaErrorMessage(error, fallback = 'Gagal memproses pengajuan TA.') {
  return apiErrorMessage(error, { fallback });
}
