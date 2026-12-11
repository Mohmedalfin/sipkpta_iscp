import api from './api.js';
import { isContinuationStage } from './academicStage.js';
import { apiErrorMessage } from './apiError.js';
import { requireDetail } from '../utils/detailQuery.js';

const supervisorWorkspace = '/api/kaprodi/manajemen-pembimbing';
const quotaPath = supervisorWorkspace + '/kuota';
const schedulePath = supervisorWorkspace + '/jadwal';

export const canPublishSupervisorDraft = (row) => Boolean(row.draf_pembimbing?.siap_ditetapkan);

export async function fetchDispositionSchedules(stage, signal) {
  return (await api.get(schedulePath, { params: { tahap: stage }, signal })).data.data;
}

export async function saveDispositionSchedule(stage, periodId, values) {
  return (await api.put(schedulePath + '/' + periodId, values, { params: { tahap: stage } })).data.data;
}

export async function saveSupervisorDraft(stage, id, dosenId, snapshot) {
  return (await api.put(`${supervisorWorkspace}/${id}/draf`, { dosen_id: dosenId, snapshot },
    { params: { tahap: stage } })).data.data;
}

export async function publishSupervisorDrafts(stage, rows, alasan) {
  const items = rows.map(({ id, draf_pembimbing }) => ({ id, snapshot: draf_pembimbing.snapshot }));
  return (await api.post(supervisorWorkspace + '/tetapkan', { items, alasan }, { params: { tahap: stage } })).data.data;
}

export async function fetchQuotaPeriods(signal) {
  return (await api.get(quotaPath, { signal })).data.data;
}

export const isSupervisorQuotaStageUnavailable = (error) =>
  error?.response?.status === 409 && error.response.data?.error?.code === 'STAGE_UNAVAILABLE';

export function supervisorQuotaQueryOptions(scope) {
  if (scope !== 'TA') return {};
  return {
    retry: (failureCount, error) => !isSupervisorQuotaStageUnavailable(error) && failureCount < 1,
    retryOnMount: false,
    refetchOnWindowFocus: (query) => !isSupervisorQuotaStageUnavailable(query.state.error),
    refetchOnReconnect: (query) => !isSupervisorQuotaStageUnavailable(query.state.error),
  };
}

export async function fetchSupervisorQuotas(periodId, params, signal) {
  return (await api.get(quotaPath + '/' + periodId, { params, signal })).data.data;
}

export async function fetchSupervisorGuidance(periodId, lecturerId, params, signal) {
  return (await api.get(`${quotaPath}/${periodId}/dosen/${lecturerId}/bimbingan`, { params, signal })).data.data;
}

export async function saveSupervisorQuota(periodId, lecturerId, body) {
  return (await api.put(`${quotaPath}/${periodId}/${lecturerId}`, body)).data.data;
}

function positiveId(value) {
  if (!['string', 'number'].includes(typeof value) || !/^[1-9]\d*$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number <= 2147483647 ? number : null;
}

function listParams(params, idKeys = []) {
  const clean = {};
  for (const key of ['page', ...idKeys]) {
    const value = positiveId(params[key]);
    if (value) clean[key] = value;
  }
  const limit = positiveId(params.limit);
  if (limit) clean.limit = Math.min(limit, 100);
  if (typeof params.q === 'string' && params.q.trim()) clean.q = params.q.trim().slice(0, 100);
  return clean;
}

/**
 * Status finalisasi & kelayakan penetapan pembimbing KP & ISCP
 */
export const STATUS_FINALISASI_KP = Object.freeze({
  ALL: '',
  BELUM_SIAP: 'BELUM_SIAP',
  SIAP_DITETAPKAN: 'SIAP_DITETAPKAN',
  SIAP_DIWARISKAN: 'SIAP_DIWARISKAN',
  PERLU_PENETAPAN_MANUAL: 'PERLU_PENETAPAN_MANUAL',
  SUDAH_DITETAPKAN: 'SUDAH_DITETAPKAN',
});

/**
 * Status pelaksanaan bimbingan KP & ISCP
 */
export const STATUS_BIMBINGAN_KP = Object.freeze({
  ALL: '',
  BELUM_DIMULAI: 'BELUM_DIMULAI',
  SUDAH_DIMULAI: 'SUDAH_DIMULAI',
});

/**
 * Pemetaan kode alasan kelayakan ke teks bahasa Indonesia yang informatif
 */
export const ALASAN_KELAYAKAN_LABEL = Object.freeze({
  ACC_ADMIN_BELUM_TERSEDIA: 'Belum mendapat persetujuan (ACC) administratif dari Admin Prodi.',
  BERKAS_BELUM_LENGKAP: 'Pemeriksaan berkas persyaratan belum lengkap (OK_LENGKAP).',
  NILAI_BELUM_LENGKAP: 'Pemeriksaan kelayakan akademik/nilai belum lengkap (OK_LENGKAP).',
  DATA_DIRI_BELUM_TERVERIFIKASI: 'Data diri mahasiswa belum diverifikasi oleh Admin Prodi.',
  PROPOSAL_TERKINI_TIDAK_TERSEDIA: 'Dokumen proposal terkini atau versi topik tidak ditemukan.',
  REVIEWER_AKTIF_BELUM_ADA: 'Belum ada dosen Reviewer aktif yang ditugaskan oleh Kaprodi.',
  REVIEW_TERKINI_BELUM_LAYAK: 'Satu atau lebih reviewer belum memberikan penilaian LAYAK pada proposal terkini.',
  KP_NOT_COMPLETED: 'Mahasiswa belum menyelesaikan Kerja Praktik atau bukti bimbingan belum lengkap.',
  SAME_TOPIC_INVALID: 'Pilihan topik lanjutan tidak valid atau tidak sesuai dengan KP sebelumnya.',
  DOCUMENT_REQUIREMENTS_INCOMPLETE: 'Dokumen persyaratan ISCP belum lengkap.',
  REVIEW_INCOMPLETE: 'Review proposal belum lengkap atau belum seluruh reviewer memberikan hasil LAYAK.',
  SUPERVISOR_UNAVAILABLE: 'Dosen pembimbing terdahulu tidak lagi aktif atau tidak memenuhi syarat.',
  SUPERVISION_STARTED: 'Aktivitas bimbingan sudah dimulai. Penugasan pembimbing terkunci.',
});

/**
 * Memvalidasi dan membersihkan parameter query untuk endpoint antrean finalisasi Kaprodi.
 *
 * @param {object} params
 * @returns {object}
 */
export function buildFinalisasiQueryParams(params = {}) {
  const clean = listParams(params, ['periode', 'pembimbing_id']);

  const allowedStatuses = [
    'BELUM_SIAP',
    'SIAP_DITETAPKAN',
    'SIAP_DIWARISKAN',
    'PERLU_PENETAPAN_MANUAL',
    'SUDAH_DITETAPKAN',
  ];

  const statusVal = params.status_finalisasi || params.status;
  if (allowedStatuses.includes(statusVal)) {
    clean.status_finalisasi = statusVal;
  }

  if (['baru', 'lama'].includes(params.sort)) {
    clean.sort = params.sort;
  }

  if (['KP', 'ISCP', 'TA'].includes(params.tahap)) {
    clean.tahap = params.tahap;
  }

  return clean;
}

/**
 * Format pesan error ramah pengguna untuk modul Finalisasi & Penetapan Pembimbing KP & ISCP
 * @param {Error|object} error - Error objek Axios atau response
 * @param {string} [defaultMessage] - Pesan cadangan jika kode tidak dikenali
 * @returns {string}
 */
export function kaprodiFinalisasiKpErrorMessage(
  error,
  defaultMessage = 'Terjadi kesalahan pada modul manajemen pembimbing.'
) {
  const errData = error?.response?.data?.error;
  const code = errData?.code;

  if (isSupervisorQuotaStageUnavailable(error)) {
    return 'Cakupan ini memerlukan tahap akademik yang aktif. Periksa status tahap di Persyaratan dan Fitur.';
  }
  if (code === 'INVALID_SUPERVISOR') {
    return 'Dosen yang dipilih bukan kandidat Pembimbing aktif pada Program Studi ini.';
  }
  if (code === 'APPLICATION_NOT_FOUND') {
    return 'Data pengajuan tidak ditemukan atau bukan milik Program Studi Anda.';
  }
  if (code === 'APPLICATION_NOT_READY') {
    return 'Pengajuan belum memenuhi seluruh syarat kelayakan (berkas, nilai akademik, data diri, atau review proposal belum LAYAK).';
  }
  if (code === 'SUPERVISOR_ALREADY_ASSIGNED') {
    return 'Dosen Pembimbing aktif sudah ditetapkan pada pengajuan ini. Gunakan fitur penggantian pembimbing jika diperlukan.';
  }
  if (code === 'SUPERVISION_STARTED') {
    return 'Bimbingan sudah dimulai. Dosen pembimbing tidak dapat diganti lagi melalui menu ini.';
  }
  if (code === 'SAME_SUPERVISOR') {
    return 'Dosen pembimbing baru harus berbeda dari dosen pembimbing saat ini.';
  }
  if (code === 'STALE_PROPOSAL') {
    return 'Versi proposal pengajuan telah diperbarui. Silakan muat ulang halaman untuk data terbaru.';
  }
  if (code === 'INVALID_APPLICATIONS') {
    return 'Satu atau lebih pengajuan tidak dapat diproses karena belum memenuhi syarat kelayakan.';
  }
  if (code === 'VALIDATION_ERROR') {
    return 'Parameter atau data penetapan tidak valid. Periksa kembali pilihan Anda.';
  }
  if (code === 'PRODI_SCOPE_UNAVAILABLE') {
    return 'Cakupan Program Studi Anda tidak ditemukan atau akun dosen Anda tidak aktif.';
  }

  return apiErrorMessage(error, { fallback: defaultMessage });
}

/**
 * Mengambil daftar antrean pengajuan untuk monitoring kelayakan & penetapan pembimbing (Cross-Stage)
 * @param {object} params
 * @param {object} [options]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<{ items: Array, pagination: object, summary?: object }>}
 */
export async function fetchKaprodiFinalisasiKpList(params = {}, { signal } = {}) {
  const cleanParams = buildFinalisasiQueryParams(params);
  const tahap = cleanParams.tahap || params.tahap;
  const url = tahap
    ? supervisorWorkspace
    : '/api/kaprodi/pengajuan-kp/finalisasi';

  const query = tahap ? { ...cleanParams, tahap } : cleanParams;
  if (tahap && params.draf_siap) query.draf_siap = '1';
  if (tahap && Number.isInteger(params.pengajuan_id) && params.pengajuan_id > 0) {
    query.pengajuan_id = params.pengajuan_id;
  }
  const response = await api.get(url, {
    params: query,
    signal,
  });

  return (
    response.data?.data || {
      items: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 1 },
    }
  );
}

/**
 * Mengambil detail lengkap kelayakan dan status pengajuan tunggal (Cross-Stage)
 * @param {number|string} id - ID pengajuan
 * @param {object} [options]
 * @param {AbortSignal} [options.signal]
 * @param {'KP'|'ISCP'} [options.stage]
 * @returns {Promise<object>}
 */
export async function fetchKaprodiFinalisasiKpDetail(id, { signal, stage } = {}) {
  const tahap = stage;
  const url = tahap
    ? `/api/kaprodi/manajemen-pembimbing/${id}`
    : `/api/kaprodi/pengajuan-kp/${id}/finalisasi`;

  const response = await api.get(url, {
    params: tahap ? { tahap } : undefined,
    signal,
  });

  const data = response.data?.data;
  return data?.item || data;
}

/** Query options for the supervisor finalisation modal; realtime events refresh this family. */
export function kaprodiFinalisasiDetailQuery(id, stage) {
  return {
    queryKey: ['kaprodi-finalisasi-kp-detail', stage, id],
    queryFn: async ({ signal }) => requireDetail(await fetchKaprodiFinalisasiKpDetail(id, { stage, signal }), id,
      'Data pengajuan tidak ditemukan atau tidak tersedia.'),
  };
}

/**
 * Mengambil daftar kandidat dosen pembimbing aktif di Program Studi
 * @param {object} params
 * @param {string} [params.q] - Pencarian nama atau kode dosen
 * @param {number} [params.pengajuan_id] - ID pengajuan
 * @param {number} [params.page=1]
 * @param {number} [params.limit=100]
 * @param {object} [options]
 * @param {AbortSignal} [options.signal]
 * @param {'KP'|'ISCP'} [options.stage]
 * @returns {Promise<{ items: Array, pagination: object }>}
 */
export async function fetchSupervisorCandidates(params = {}, { signal, stage } = {}) {
  const cleanParams = listParams(params, ['pengajuan_id']);
  const tahap = stage || params.stage;

  if (isContinuationStage(tahap)) {
    if (!cleanParams.pengajuan_id) throw new Error('ID pengajuan diperlukan untuk memuat kandidat pembimbing.');
    const response = await api.get(
      `/api/kaprodi/manajemen-pembimbing/${cleanParams.pengajuan_id}/kandidat`,
      { params: { ...listParams(params), tahap }, signal }
    );
    return (
      response.data?.data || {
        items: [],
        pagination: { page: 1, limit: 20, total: 0, total_pages: 1 },
      }
    );
  }

  const response = await api.get('/api/kaprodi/pembimbing-kp/kandidat', {
    params: cleanParams,
    signal,
  });

  return (
    response.data?.data || {
      items: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 1 },
    }
  );
}

/**
 * Menetapkan Dosen Pembimbing tunggal untuk satu pengajuan yang sudah layak (Cross-Stage)
 * @param {number|string} id - ID pengajuan
 * @param {object} payload - { dosen_id, expected_dokumen_pengajuan_id, expected_versi_topik_id }
 * @param {object} [options]
 * @param {'KP'|'ISCP'} [options.stage]
 * @returns {Promise<object>}
 */
export async function assignSupervisor(id, payload = {}, { stage } = {}) {
  if (isContinuationStage(stage)) {
    const body = {
      dosen_id: Number(payload.dosen_id),
      expected_dokumen_pengajuan_id: Number(payload.expected_dokumen_pengajuan_id),
      expected_versi_topik_id: Number(payload.expected_versi_topik_id),
    };
    const response = await api.post(
      `/api/kaprodi/manajemen-pembimbing/${id}/tetapkan`,
      body,
      { params: { tahap: stage } }
    );
    return response.data?.data;
  }

  const body = {
    dosen_id: Number(payload.dosen_id),
    expected_dokumen_pengajuan_id: Number(payload.expected_dokumen_pengajuan_id),
  };
  const response = await api.post(`/api/kaprodi/pengajuan-kp/${id}/pembimbing`, body);
  return response.data?.data;
}

/**
 * Mengulang pewarisan pembimbing KP untuk pengajuan ISCP
 * @param {number|string} id - ID pengajuan
 * @returns {Promise<object>}
 */
export const retryIscpInheritance = (id) => retrySupervisorInheritance(id, 'ISCP');

export async function retrySupervisorInheritance(id, stage) {
  const response = await api.post(
    `/api/kaprodi/manajemen-pembimbing/${id}/wariskan-ulang`,
    {},
    { params: { tahap: stage } }
  );
  return response.data?.data;
}

/**
 * Menetapkan Dosen Pembimbing secara massal untuk beberapa pengajuan KP yang sudah layak
 * @param {Array<{ pengajuan_id: number, dosen_id: number, expected_dokumen_pengajuan_id: number }>} assignments
 * @returns {Promise<object>}
 */
export async function assignSupervisorBulk(assignments = []) {
  const cleanAssignments = assignments.map((row) => ({
    pengajuan_id: Number(row.pengajuan_id),
    dosen_id: Number(row.dosen_id),
    expected_dokumen_pengajuan_id: Number(row.expected_dokumen_pengajuan_id),
  }));

  const response = await api.post('/api/kaprodi/pembimbing-kp/bulk', {
    assignments: cleanAssignments,
    konfirmasi: true,
  });
  return response.data?.data;
}

/**
 * Mengganti Dosen Pembimbing aktif sebelum bimbingan dimulai (Cross-Stage)
 * @param {number|string} id - ID pengajuan
 * @param {object} payload - { dosen_baru_id, alasan_penggantian, expected_penugasan_id }
 * @param {object} [options]
 * @param {'KP'|'ISCP'} [options.stage]
 * @returns {Promise<object>}
 */
export async function replaceSupervisor(id, payload = {}, { stage } = {}) {
  const dosenIdBaru = Number(payload.dosen_baru_id || payload.dosen_id_baru);
  const alasan = String(
    payload.alasan_penggantian || payload.alasan_perubahan || payload.alasan || ''
  ).trim();

  if (isContinuationStage(stage)) {
    const body = {
      dosen_id_baru: dosenIdBaru,
      alasan,
      ...(payload.expected_penugasan_id
        ? { expected_penugasan_id: Number(payload.expected_penugasan_id) }
        : {}),
    };
    const response = await api.post(
      `/api/kaprodi/manajemen-pembimbing/${id}/ganti`,
      body,
      { params: { tahap: stage } }
    );
    return response.data?.data;
  }

  const body = {
    dosen_baru_id: dosenIdBaru,
    alasan_penggantian: alasan,
  };
  const response = await api.post(`/api/kaprodi/pengajuan-kp/${id}/pembimbing/ganti`, body);
  return response.data?.data;
}

/**
 * Mengunduh berkas dokumen proposal pengajuan (Cross-Stage)
 * @param {number|string} pengajuanId
 * @param {number|string} dokumenId
 * @param {object} [options]
 * @param {'KP'|'ISCP'} [options.stage]
 * @returns {Promise<Blob>}
 */
export async function downloadProposalDocument(pengajuanId, dokumenId, { stage } = {}) {
  const url =
    isContinuationStage(stage)
      ? `/api/kaprodi/akademik/penugasan-reviewer/${pengajuanId}/dokumen/${dokumenId}/file`
      : `/api/kaprodi/pengajuan/${pengajuanId}/dokumen/${dokumenId}/file`;

  const response = await api.get(url, {
    params: isContinuationStage(stage) ? { tahap: stage } : undefined,
    responseType: 'blob',
  });
  return response.data;
}

/**
 * Mengambil daftar penugasan pembimbing KP (aktif/nonaktif/histori)
 * @param {object} params
 * @param {object} [options]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<{ items: Array, pagination: object }>}
 */
export async function fetchSupervisorAssignments(params = {}, { signal } = {}) {
  const cleanParams = listParams(params, ['periode', 'dosen_id']);
  delete cleanParams.q;
  if (['AKTIF', 'NONAKTIF'].includes(params.status)) cleanParams.status = params.status;

  const response = await api.get('/api/kaprodi/pembimbing-kp/penugasan', {
    params: cleanParams,
    signal,
  });

  return (
    response.data?.data || {
      items: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 1 },
    }
  );
}
