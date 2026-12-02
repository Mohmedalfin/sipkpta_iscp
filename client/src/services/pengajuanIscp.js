import { createStudentApplicationApi } from './studentApplicationApi.js';
import { apiErrorMessage } from './apiError.js';

export const ISCP_PATHS = Object.freeze({
  LANJUT: 'LANJUT',
  BARU: 'BARU',
});

export const ISCP_STATUS_PENGAJUAN = Object.freeze({
  DRAFT: 'DRAFT',
  DIAJUKAN: 'DIAJUKAN',
  ACC: 'ACC',
  TIDAK_ACC: 'TIDAK_ACC',
});

/**
 * Pemetaan pesan kesalahan backend ke bahasa Indonesia yang ramah pengguna
 */
export function pengajuanIscpErrorMessage(error, defaultMessage = 'Terjadi kesalahan pada proses pengajuan ISCP.') {
  const errData = error?.response?.data?.error;
  const code = errData?.code;
  const backendMessage = errData?.message;

  if (code === 'KP_BELUM_SELESAI' || code === 'BUKTI_KP_TIDAK_KONSISTEN') {
    return 'Anda belum menyelesaikan Kerja Praktik (KP) atau bukti kelulusan KP belum disahkan oleh Pembimbing.';
  }
  if (code === 'KP_PRASYARAT_TIDAK_DITEMUKAN') {
    return 'Data pengajuan KP prasyarat tidak ditemukan pada akun Anda.';
  }
  if (code === 'PERSONAL_DATA_NOT_VERIFIED') {
    return 'Data diri Anda belum diverifikasi oleh Admin Program Studi. Harap lengkapi berkas data diri terlebih dahulu.';
  }
  if (code === 'APPLICATION_ALREADY_EXISTS') {
    return 'Anda sudah memiliki pengajuan ISCP pada periode akademik ini.';
  }
  if (code === 'APPLICATION_LOCKED') {
    return 'Pengajuan ISCP sedang dalam proses pemeriksaan dan tidak dapat diubah.';
  }
  if (code === 'APPLICATION_NOT_FOUND') {
    return 'Data pengajuan ISCP tidak ditemukan atau bukan milik Anda.';
  }
  if (code === 'JADWAL_BELUM_DIBUKA') {
    return 'Jadwal pendaftaran ISCP untuk periode ini belum dibuka oleh Program Studi.';
  }
  if (code === 'JADWAL_DITUTUP') {
    return 'Jadwal pendaftaran ISCP untuk periode ini telah ditutup.';
  }
  if (code === 'PERIODE_TIDAK_VALID') {
    return 'Periode akademik yang dipilih tidak aktif atau jadwal pendaftaran tidak tersedia.';
  }
  if (code === 'KONFIGURASI_ISCP_BELUM_SIAP') {
    return 'Konfigurasi persyaratan dokumen ISCP belum disiapkan oleh Program Studi.';
  }
  if (code === 'INVALID_CONTINUATION_THEME') {
    return 'Untuk jalur LANJUT, tema penelitian wajib mengikuti tema KP sebelumnya.';
  }
  if (code === 'KP_TOPIC_UNAVAILABLE') {
    return 'Data topik KP sebelumnya tidak ditemukan untuk melanjutkan ke jalur LANJUT.';
  }
  if (code === 'PROPOSAL_REQUIRED') {
    return 'Dokumen proposal ISCP wajib diunggah sebelum pengajuan dapat dikirim.';
  }
  if (code === 'REQUIRED_FILES_MISSING') {
    return 'Masih ada berkas persyaratan wajib yang belum diunggah.';
  }
  if (code === 'RATE_LIMITED') {
    return 'Terlalu banyak permintaan unggah berkas. Silakan coba kembali beberapa saat lagi.';
  }

  if (backendMessage && typeof backendMessage === 'string') {
    return backendMessage;
  }

  return apiErrorMessage(error, { fallback: defaultMessage });
}

export const iscpApplicationApi = createStudentApplicationApi({
  basePath: '/api/mahasiswa/pengajuan-iscp',
  eligibilityPath: '/api/mahasiswa/kelayakan-iscp',
});

export const {
  getEligibility: getIscpEligibility,
  list: listAllOwnIscpApplications,
  getDetail: getIscpApplicationDetail,
  createDraft: createIscpDraft,
  updateDraft: updateIscpDraft,
  uploadDocument: uploadIscpDocument,
  downloadDocument: downloadIscpDocument,
  submit: submitIscpApplication,
  reviseAdministration: reviseIscpAdministration,
  reviseProposal: reviseIscpProposal,
  getHistory: getIscpApplicationHistory,
} = iscpApplicationApi;
