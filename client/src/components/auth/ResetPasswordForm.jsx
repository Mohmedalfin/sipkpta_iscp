import { useState } from 'react';
import { passwordRequirements } from '../../utils/passwordReset.js';
import AuthSubmitButton from './AuthSubmitButton.jsx';
import FormAlert from './FormAlert.jsx';
import FormField from './FormField.jsx';
import PasswordInput from './PasswordInput.jsx';
import PasswordRequirementList from './PasswordRequirementList.jsx';

export default function ResetPasswordForm({ pending, serverError, policyError, onPasswordChange, onSubmit }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const requirements = passwordRequirements(newPassword, confirmPassword);
  const ready = requirements.every(({ met }) => met);

  function handleSubmit(event) {
    event.preventDefault();
    if (ready) onSubmit({ newPassword, confirmPassword });
  }

  function update(setter) {
    return (event) => { setter(event.target.value); onPasswordChange(); };
  }

  return (
    <form className="space-y-5 3xl:space-y-4" onSubmit={handleSubmit} noValidate>
      <FormAlert>{serverError}</FormAlert>
      <FormField id="new-password" label="Kata sandi baru" required error={policyError}>
        <PasswordInput id="new-password" name="new_password" autoComplete="new-password" autoFocus value={newPassword}
          onChange={update(setNewPassword)} aria-invalid={Boolean(policyError)}
          aria-describedby={policyError ? 'new-password-error' : 'password-requirements'} disabled={pending} />
      </FormField>
      <FormField id="confirm-password" label="Konfirmasi kata sandi baru" required>
        <PasswordInput id="confirm-password" name="confirm_password" autoComplete="new-password" value={confirmPassword}
          onChange={update(setConfirmPassword)} aria-describedby="password-requirements" disabled={pending} />
      </FormField>
      <div className="space-y-2">
        <PasswordRequirementList id="password-requirements" requirements={requirements} />
        <p className="text-xs text-muted">Hindari tanggal lahir atau kata sandi yang mudah ditebak.</p>
      </div>
      <AuthSubmitButton pending={pending} pendingLabel="Menyimpan…" disabled={!ready}>Simpan kata sandi baru</AuthSubmitButton>
    </form>
  );
}
