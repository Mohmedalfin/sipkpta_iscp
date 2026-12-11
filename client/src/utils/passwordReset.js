/**
 * Aturan sisi client untuk lupa/atur ulang kata sandi. Nilai mengikuti kontrak server:
 * server/src/controllers/password-reset.controller.js, server/src/security/password-reset-token.js,
 * dan jeda permintaan 60 detik pada server/src/services/password-reset.service.js.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 1024;
export const EMAIL_MAX_LENGTH = 254;
export const RESEND_COOLDOWN_SECONDS = 60;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const normalizeEmail = (email) => email.trim().toLowerCase();

export function validateResetEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return 'Masukkan email terdaftar.';
  if (normalized.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(normalized)) return 'Format email tidak valid.';
  return null;
}

export const isResetToken = (token) => typeof token === 'string' && RESET_TOKEN_PATTERN.test(token);

/** Syarat yang dapat diperiksa di client; kebijakan tanggal lahir hanya dapat dinilai server. */
export function passwordRequirements(newPassword, confirmPassword) {
  return [
    { key: 'length', label: `Minimal ${PASSWORD_MIN_LENGTH} karakter`,
      met: newPassword.length >= PASSWORD_MIN_LENGTH && newPassword.length <= PASSWORD_MAX_LENGTH },
    { key: 'match', label: 'Kedua isian kata sandi sama', met: confirmPassword.length > 0 && newPassword === confirmPassword },
  ];
}

export const RESET_POLICY_MESSAGE = 'Kata sandi tidak boleh berupa tanggal lahir Anda. Gunakan kata sandi lain.';
