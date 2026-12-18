import api from './api.js';

export async function fetchSupervisorDispositionNotice(signal) {
  return (await api.get('/api/konfigurasi/akademik/jadwal-disposisi-pembimbing', { signal })).data.data;
}

export async function fetchRunningPeriod(signal) {
  return (await api.get('/api/konfigurasi/akademik/periode-berjalan', { signal })).data.data;
}

export async function fetchAcademicAvailability(stage, { signal } = {}) {
  const { data } = await api.get('/api/konfigurasi/akademik/ketersediaan', {
    params: { tahap: stage, jenis_proses: 'PENGAJUAN_REGULER' }, signal,
  });
  return data.data;
}
import { apiErrorMessage } from './apiError.js';

const root = '/api/admin-prodi/konfigurasi';
const resources = Object.freeze({
  periods: 'periode-akademik',
  schedules: 'jadwal-proses',
  curriculum: 'kurikulum',
  stages: 'tahap-akademik',
  documents: 'jenis-dokumen',
  requirements: 'persyaratan-pengajuan',
});

function path(resource, id) {
  const name = resources[resource];
  if (!name) throw new Error('Sumber konfigurasi tidak dikenal.');
  return `${root}/${name}${id === undefined ? '' : `/${encodeURIComponent(id)}`}`;
}

export const ADMIN_APPLICATION_PERIODS_KEY = ['admin-application-periods'];

export async function listAdminApplicationPeriods({ signal } = {}) {
  const payload = await listSettings('periods', { limit: 100 }, { signal });
  return Array.isArray(payload) ? payload : payload?.data ?? payload?.items ?? [];
}

export async function listSettings(resource, params = {}, { signal } = {}) {
  const { data } = await api.get(path(resource), { params, signal });
  return data.data;
}

export async function getSetting(resource, id) {
  const { data } = await api.get(path(resource, id));
  return data.data;
}

export async function createSetting(resource, payload) {
  const { data } = await api.post(path(resource), payload);
  return data.data;
}

export async function updateSetting(resource, id, payload) {
  const { data } = await api.patch(path(resource, id), payload);
  return data.data;
}

export async function toggleSetting(resource, id, active) {
  const { data } = await api.post(`${path(resource, id)}/${active ? 'aktivasi' : 'nonaktivasi'}`);
  return data.data;
}

export async function getAvailability(tahap, jenis_proses, { signal } = {}) {
  const { data } = await api.get('/api/konfigurasi/akademik/ketersediaan', {
    params: { tahap, jenis_proses }, signal,
  });
  return data.data;
}

export function settingsError(error) {
  return apiErrorMessage(error, {
    fallback: error?.response?.status === 409 ? 'Konfigurasi bertentangan dengan data yang sudah ada.' :
      'Permintaan belum dapat diproses. Periksa koneksi dan coba lagi.',
    networkMessage: 'Permintaan belum dapat diproses. Periksa koneksi dan coba lagi.',
  });
}
