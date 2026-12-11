import AuthFootnote from '../components/auth/AuthFootnote.jsx';
import AuthHeader from '../components/auth/AuthHeader.jsx';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import BackToLoginLink from '../components/auth/BackToLoginLink.jsx';
import ForgotPasswordForm from '../components/auth/ForgotPasswordForm.jsx';
import ForgotPasswordSent from '../components/auth/ForgotPasswordSent.jsx';
import { IconMail } from '../components/common/Icons.jsx';
import useForgotPassword from '../hooks/useForgotPassword.js';

const EYEBROW = 'Pemulihan akun';

export default function ForgotPasswordPage() {
  const flow = useForgotPassword();

  return (
    <AuthLayout>
      {flow.sent ? (
        <>
          <AuthHeader eyebrow={EYEBROW} title="Periksa email Anda" icon={IconMail}
            description={<>Jika <span className="font-semibold text-ink break-all">{flow.email}</span> terdaftar dan aktif, tautan untuk membuat kata sandi baru telah dikirim.</>} />
          <ForgotPasswordSent cooldown={flow.cooldown} pending={flow.pending} error={flow.error}
            onResend={flow.resend} onChangeEmail={flow.changeEmail} />
          <BackToLoginLink className="mt-6" />
        </>
      ) : (
        <>
          <AuthHeader eyebrow={EYEBROW} title="Lupa kata sandi?"
            description="Masukkan email yang terdaftar di SIPKITA. Kami akan mengirim tautan untuk membuat kata sandi baru." />
          <div className="page-entrance-item [--entrance-delay:180ms]">
            <ForgotPasswordForm defaultEmail={flow.email} pending={flow.pending} serverError={flow.error} onSubmit={flow.send} />
            <BackToLoginLink className="mt-6" />
          </div>
          <AuthFootnote>Tidak memiliki akses ke email terdaftar? Hubungi Admin Program Studi.</AuthFootnote>
        </>
      )}
    </AuthLayout>
  );
}
