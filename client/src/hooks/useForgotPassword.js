import { useState } from 'react';
import { authErrorMessage, requestPasswordReset } from '../services/auth.js';
import { normalizeEmail, RESEND_COOLDOWN_SECONDS } from '../utils/passwordReset.js';
import useCountdown from './useCountdown.js';

/** Alur permintaan tautan reset: kirim, kirim ulang setelah jeda, atau ganti email. */
export default function useForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const { remaining: cooldown, start: startCooldown } = useCountdown();

  async function send(rawEmail) {
    const normalized = normalizeEmail(rawEmail);
    setPending(true);
    setError('');
    try {
      await requestPasswordReset(normalized);
      setEmail(normalized);
      setSent(true);
      startCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (requestError) {
      setError(authErrorMessage(requestError, 'Permintaan reset kata sandi belum dapat diproses.'));
    } finally {
      setPending(false);
    }
  }

  return {
    email, sent, pending, error, cooldown, send,
    resend: () => send(email),
    changeEmail: () => { setSent(false); setError(''); },
  };
}
