import { createAdminApplicationApi } from './adminApplicationApi.js';

/**
 * Status pengajuan administratif ISCP
 */
export const ADMIN_ISCP_STATUS_PENGAJUAN = Object.freeze({
  DIAJUKAN: 'DIAJUKAN',
  ACC: 'ACC',
  TIDAK_ACC: 'TIDAK_ACC',
});

/**
 * Status pemeriksaan kategori Berkas dan Nilai
 */
export const ADMIN_ISCP_CATEGORY_STATUS = Object.freeze({
  BELUM_DIPERIKSA: 'BELUM_DIPERIKSA',
  BELUM_OK: 'BELUM_OK',
  OK_LENGKAP: 'OK_LENGKAP',
});

export const adminIscpApplicationApi = createAdminApplicationApi('ISCP');

export const {
  list: fetchAdminIscpApplications,
  detail: fetchAdminIscpDetail,
  downloadDocument: downloadAdminIscpDocumentFile,
  examine: examineAdminIscpCategory,
  decide: decideAdminIscpApplication,
  errorMessage: adminPengajuanIscpErrorMessage,
} = adminIscpApplicationApi;
