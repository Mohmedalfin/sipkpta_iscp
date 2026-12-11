import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { authErrorMessage, resetPassword } from '../services/auth.js';
import { classifyResetFailure, isResetToken, RESET_FAILURE } from '../utils/passwordReset.js';

export const RESET_VIEW = Object.freeze({ FORM: 'form', INVALID: 'invalid', SUCCESS: 'success' });

/** Mengambil token dari `?token=` sekali, lalu menghapusnya dari address bar agar tidak tersimpan di riwayat. */
function useResetTokenFromUrl() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() => params.get('token'));
  const hasTokenInUrl = params.has('token');

  useEffect(() => {
    if (hasTokenInUrl) navigate(pathname, { replace: true });
  }, [hasTokenInUrl, pathname, navigate]);

  return token;
}

/** Alur atur ulang kata sandi; `onSuccess` dipanggil setelah server mencabut seluruh sesi akun. */
export default function useResetPassword({ onSuccess }) {
  const token = useResetTokenFromUrl();
  const [view, setView] = useState(() => (isResetToken(token) ? RESET_VIEW.FORM : RESET_VIEW.INVALID));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [policyError, setPolicyError] = useState('');

  async function submit({ newPassword, confirmPassword }) {
    setPending(true);
    setError('');
    setPolicyError('');
    try {
      await resetPassword({ token, newPassword, confirmPassword });
      onSuccess();
      setView(RESET_VIEW.SUCCESS);
    } catch (requestError) {
      const failure = classifyResetFailure(requestError);
      if (failure.type === RESET_FAILURE.INVALID_TOKEN) setView(RESET_VIEW.INVALID);
      else if (failure.type === RESET_FAILURE.POLICY) setPolicyError(failure.message);
      else setError(authErrorMessage(requestError, 'Kata sandi belum dapat diperbarui. Coba lagi.'));
    } finally {
      setPending(false);
    }
  }

  return { view, pending, error, policyError, submit, clearPolicyError: () => setPolicyError('') };
}
