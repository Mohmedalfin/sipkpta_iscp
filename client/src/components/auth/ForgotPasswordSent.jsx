import FormAlert from './FormAlert.jsx';

const linkButtonClass = 'rounded font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:text-muted disabled:no-underline cursor-pointer disabled:cursor-not-allowed';

function formatCooldown(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function ForgotPasswordSent({ cooldown, pending, error, onResend, onChangeEmail }) {
  const steps = [
    'Buka email dari SIPKITA, periksa juga folder Spam atau Promosi.',
    <>Klik tombol <span className="font-semibold text-ink">Atur ulang kata sandi</span> pada email.</>,
    'Tautan hanya berlaku sebentar dan dapat dipakai satu kali.',
  ];
  return (
    <div className="page-entrance-item [--entrance-delay:180ms] space-y-5">
      <FormAlert>{error}</FormAlert>
      <ol className="space-y-2.5 rounded-xl border border-line bg-white p-4 text-sm text-secondary">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-2.5"><span className="font-bold text-brand" aria-hidden="true">{index + 1}</span><span>{step}</span></li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-secondary" aria-live="polite">
          Belum menerima email?{' '}
          <button type="button" className={linkButtonClass} onClick={onResend} disabled={pending || cooldown > 0}>
            {pending ? 'Mengirim…' : cooldown > 0 ? `Kirim ulang (${formatCooldown(cooldown)})` : 'Kirim ulang'}
          </button>
        </p>
        <button type="button" className={linkButtonClass} onClick={onChangeEmail} disabled={pending}>Ganti email</button>
      </div>
    </div>
  );
}
