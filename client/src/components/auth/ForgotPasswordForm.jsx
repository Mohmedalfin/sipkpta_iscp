import { useState } from 'react';
import { validateResetEmail } from '../../utils/passwordReset.js';
import AuthSubmitButton from './AuthSubmitButton.jsx';
import FormAlert from './FormAlert.jsx';
import FormField from './FormField.jsx';

export default function ForgotPasswordForm({ defaultEmail = '', pending, serverError, onSubmit }) {
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    const validationError = validateResetEmail(email);
    setError(validationError);
    if (!validationError) onSubmit(email);
  }

  return (
    <form className="space-y-5 3xl:space-y-4" onSubmit={handleSubmit} noValidate>
      <FormAlert>{serverError}</FormAlert>
      <FormField id="reset-email" label="Email terdaftar" required error={error}>
        <input id="reset-email" name="email" type="email" inputMode="email" autoComplete="email" autoFocus
          value={email} onChange={(event) => { setEmail(event.target.value); setError(null); }}
          aria-invalid={Boolean(error)} aria-describedby={error ? 'reset-email-error' : 'reset-email-hint'}
          className="auth-input" placeholder="nama@email.com" disabled={pending} />
        {!error && <p id="reset-email-hint" className="mt-2 text-xs text-muted">Gunakan email yang tercatat pada akun Anda, bukan NIM atau NIDN.</p>}
      </FormField>
      <AuthSubmitButton pending={pending} pendingLabel="Mengirim tautan…">Kirim tautan reset</AuthSubmitButton>
    </form>
  );
}
