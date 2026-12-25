import api from './api.js';
import { apiErrorMessage } from './apiError.js';

export async function login(credentials) {
  const { data } = await api.post('/api/auth/login', credentials);
  return data.data;
}

export async function selectActiveRole(role) {
  const { data } = await api.post('/api/auth/active-role', { role });
  return data.data;
}

export async function getCurrentUser() {
  const { data } = await api.get('/api/auth/me');
  return data.data.user;
}

export async function getOwnProfile() {
  const { data } = await api.get('/api/auth/profile');
  return data.data.profile;
}

export async function logout() {
  await api.post('/api/auth/logout');
}

export async function requestPasswordReset(email) {
  await api.post('/api/auth/forgot-password', { email });
}

export async function resetPassword({ token, newPassword, confirmPassword }) {
  await api.post('/api/auth/reset-password', { token, newPassword, confirmPassword });
}

/** Kode error bisnis dari respons API auth, atau `undefined` untuk error jaringan/teknis. */
export const authErrorCode = (error) => error?.response?.data?.error?.code;

export function authErrorMessage(error, fallback = 'Permintaan tidak dapat diproses.') {
  if (!error.response) return 'Server belum dapat dihubungi. Periksa koneksi lalu coba lagi.';
  if (error.response.status === 429) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  return apiErrorMessage(error, { fallback });
}
