import { Link } from 'react-router-dom';
import AuthHeader from '../components/auth/AuthHeader.jsx';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import BackToLoginLink from '../components/auth/BackToLoginLink.jsx';
import ResetPasswordForm from '../components/auth/ResetPasswordForm.jsx';
import { IconCheckCircle, IconExclamationTriangle, IconLockClosed } from '../components/common/Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import useResetPassword, { RESET_VIEW } from '../hooks/useResetPassword.js';

const EYEBROW = 'Atur ulang kata sandi';
const sectionClass = 'page-entrance-item [--entrance-delay:180ms]';

export default function ResetPasswordPage() {
  const { clear } = useAuth();
  const flow = useResetPassword({ onSuccess: clear });

  return (
    <AuthLayout>
      {flow.view === RESET_VIEW.SUCCESS && (
        <>
          <AuthHeader eyebrow={EYEBROW} title="Kata sandi berhasil diperbarui" icon={IconCheckCircle} tone="success"
            description="Silakan masuk kembali menggunakan kata sandi baru Anda." />
          <div className={sectionClass + ' space-y-6'}>
            <p className="rounded-xl border border-line bg-white p-4 text-sm text-secondary">
              Demi keamanan, akun Anda telah dikeluarkan dari semua perangkat yang sebelumnya masuk.
            </p>
            <Link to="/login" replace className="primary-button">Masuk ke SIPKITA</Link>
          </div>
        </>
      )}
      {flow.view === RESET_VIEW.INVALID && (
        <>
          <AuthHeader eyebrow={EYEBROW} title="Tautan tidak dapat digunakan" icon={IconExclamationTriangle} tone="warning"
            description="Tautan reset sudah kedaluwarsa, pernah dipakai, atau tidak lengkap. Demi keamanan, setiap tautan hanya berlaku sebentar dan satu kali pakai." />
          <div className={sectionClass}>
            <Link to="/lupa-kata-sandi" replace className="primary-button">Minta tautan baru</Link>
            <BackToLoginLink className="mt-6" />
          </div>
        </>
      )}
      {flow.view === RESET_VIEW.FORM && (
        <>
          <AuthHeader eyebrow={EYEBROW} title="Buat kata sandi baru" icon={IconLockClosed}
            description="Kata sandi baru akan menggantikan kata sandi lama untuk semua peran pada akun Anda." />
          <div className={sectionClass}>
            <ResetPasswordForm pending={flow.pending} serverError={flow.error} policyError={flow.policyError}
              onPasswordChange={flow.clearPolicyError} onSubmit={flow.submit} />
            <BackToLoginLink className="mt-6" />
          </div>
        </>
      )}
    </AuthLayout>
  );
}
