import { useState } from 'react';
import { IconEye, IconEyeSlash } from '../common/Icons.jsx';

/** Input kata sandi dengan tombol tampilkan/sembunyikan; props lain diteruskan ke `<input>`. */
export default function PasswordInput({ id, disabled, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? IconEyeSlash : IconEye;
  return (
    <div className="relative">
      <input id={id} type={visible ? 'text' : 'password'} className="auth-input pr-11" disabled={disabled} {...inputProps} />
      <button type="button" onClick={() => setVisible((current) => !current)} disabled={disabled}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-controls={id} aria-pressed={visible}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand disabled:opacity-50 cursor-pointer">
        <Icon className="size-5" />
      </button>
    </div>
  );
}
