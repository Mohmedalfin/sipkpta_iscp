import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthFootnote from '../components/auth/AuthFootnote.jsx';
import AuthHeader from '../components/auth/AuthHeader.jsx';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import LoginForm from '../components/auth/LoginForm.jsx';
import RolePicker from '../components/auth/RolePicker.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { authErrorMessage } from '../services/auth.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const { session, initializing, signIn, chooseRole, clear } = useAuth();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [pendingRole, setPendingRole] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!initializing && session?.user.activeRole &&
        session.user.roleAvailability?.[session.user.activeRole]?.enabled !== false) {
      navigate('/', { replace: true });
    }
  }, [initializing, session, navigate]);

  async function handleLogin(credentials) {
    setPending(true);
    setError('');
    try {
      const next = await signIn(credentials);
      toast.success('Berhasil masuk ke akun SIPKITA!');
      if (next.user.activeRole) navigate('/', { replace: true });
      return true;
    } catch (requestError) {
      const msg = authErrorMessage(requestError, 'Login gagal. Periksa identitas dan kata sandi.');
      setError(msg);
      toast.error(msg);
      return false;
    } finally {
      setPending(false);
    }
  }

  async function handleRole(role) {
    setPendingRole(role);
    setError('');
    try {
      await chooseRole(role);
      toast.success(`Berhasil masuk sebagai ${role}.`);
      navigate('/', { replace: true });
    } catch (requestError) {
      const msg = authErrorMessage(requestError, 'Peran tidak dapat diaktifkan.');
      setError(msg);
      toast.error(msg);
    } finally {
      setPendingRole(null);
    }
  }

  const needsRole = session && (!session.user.activeRole ||
    session.user.roleAvailability?.[session.user.activeRole]?.enabled === false);

  return (
    <AuthLayout>
      {initializing ? (
        <div className="flex items-center gap-3 text-sm text-secondary" role="status">
          <span className="size-5 animate-spin rounded-full border-2 border-line border-t-brand motion-reduce:animate-none" aria-hidden="true" />
          Memeriksa sesi…
        </div>
      ) : needsRole ? (
        <>
          <RolePicker roles={session.user.roles} pendingRole={pendingRole} error={error} onSelect={handleRole} />
          <button type="button" className="mt-6 text-sm font-semibold text-secondary underline decoration-line underline-offset-4 hover:text-ink cursor-pointer" onClick={clear} disabled={Boolean(pendingRole)}>
            Masuk dengan akun lain
          </button>
        </>
      ) : (
        <>
          <AuthHeader eyebrow="Selamat datang di SIPKITA" title="Masuk ke akun Anda" />
          <div className="page-entrance-item [--entrance-delay:180ms]">
            <LoginForm onSubmit={handleLogin} pending={pending} serverError={error} />
          </div>
          <AuthFootnote className="mt-3.5 sm:mt-2">
            Akses akun mengikuti kewenangan dan peran yang diberikan oleh pengelola sistem.
          </AuthFootnote>
        </>
      )}
    </AuthLayout>
  );
}
