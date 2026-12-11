import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AuthSubmitButton from './AuthSubmitButton.jsx';
import FormAlert from './FormAlert.jsx';
import FormField from './FormField.jsx';

export default function LoginForm({ onSubmit, pending, serverError }) {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setLoginId('');
    setPassword('');
  }, []);

  function validate() {
    const next = {};
    const normalizedLoginId = loginId.trim();
    if (!normalizedLoginId) next.loginId = 'Masukkan NIM atau NIDN.';
    else if (normalizedLoginId.length > 50 || !/^[A-Za-z0-9._-]+$/.test(normalizedLoginId)) {
      next.loginId = 'Identitas hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.';
    }
    if (!password) next.password = 'Masukkan kata sandi.';
    else if (password.length < 8) next.password = 'Kata sandi minimal 8 karakter.';
    else if (password.length > 1024) next.password = 'Kata sandi terlalu panjang.';
    setErrors(next);
    return { valid: Object.keys(next).length === 0, normalizedLoginId };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const result = validate();
    if (!result.valid) return;
    const succeeded = await onSubmit({ login_id: result.normalizedLoginId, password });
    if (succeeded) setPassword('');
  }

  return (
    <form className="space-y-3.5 sm:space-y-5 3xl:space-y-4" onSubmit={handleSubmit} autoComplete="off" noValidate>
      <FormAlert>{serverError}</FormAlert>
      <FormField id="login-id" label="NIM / NIDN" required error={errors.loginId}>
        <input
          id="login-id"
          name="login_id"
          type="text"
          autoComplete="off"
          autoFocus
          value={loginId}
          onChange={(event) => { setLoginId(event.target.value); setErrors((current) => ({ ...current, loginId: null })); }}
          aria-invalid={Boolean(errors.loginId)}
          aria-describedby={errors.loginId ? 'login-id-error' : undefined}
          className="auth-input"
          placeholder="Masukkan NIM atau NIDN"
          disabled={pending}
        />
      </FormField>

      <FormField id="password" label="Kata Sandi" required error={errors.password}>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: null })); }}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? 'password-error' : undefined}
          className="auth-input"
          placeholder="••••••••"
          disabled={pending}
        />
      </FormField>

      <div className="flex justify-end -mt-2 3xl:-mt-1.5">
        <Link
          to="/lupa-kata-sandi"
          className="text-[13px] 3xl:text-[12px] font-bold text-brand hover:text-brand-hover hover:underline transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand rounded"
        >
          Lupa kata sandi?
        </Link>
      </div>

      <AuthSubmitButton pending={pending} pendingLabel="Memeriksa akun…">Masuk ke Akun</AuthSubmitButton>
    </form>
  );
}

