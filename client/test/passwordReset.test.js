import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { buildSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { classifyResetFailure, isResetToken, normalizeEmail, passwordRequirements, RESET_FAILURE,
  validateResetEmail } from '../src/utils/passwordReset.js';

const require = createRequire(import.meta.url);
const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: `
      export { default as ForgotPasswordForm } from './ForgotPasswordForm.jsx';
      export { default as ForgotPasswordSent } from './ForgotPasswordSent.jsx';
      export { default as ResetPasswordForm } from './ResetPasswordForm.jsx';
      export { default as AuthHeader } from './AuthHeader.jsx';
      export { default as LoginForm } from './LoginForm.jsx';
    `,
    resolveDir: 'client/src/components/auth',
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  packages: 'external',
  jsx: 'automatic',
  define: { 'import.meta.env': '{}' },
  write: false,
});
const module = { exports: {} };
new Function('module', 'exports', 'require', bundle.text)(module, module.exports, require);
const { ForgotPasswordForm, ForgotPasswordSent, ResetPasswordForm, AuthHeader, LoginForm } = module.exports;
const render = (component, props) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(component, props)));
const noop = () => {};

test('validasi email reset mengikuti kontrak server', () => {
  assert.equal(normalizeEmail('  Nama@Email.COM '), 'nama@email.com');
  assert.equal(validateResetEmail('   '), 'Masukkan email terdaftar.');
  assert.equal(validateResetEmail('bukan-email'), 'Format email tidak valid.');
  assert.equal(validateResetEmail(`${'a'.repeat(250)}@x.id`), 'Format email tidak valid.');
  assert.equal(validateResetEmail(' Nama@Email.com '), null);
});

test('format token reset sama dengan server: 43 karakter base64url', () => {
  assert.equal(isResetToken('xK9_L20mPaB-8qY1v7w5rT3uIoP9aZbC4dEfGhIjKlM'), true);
  assert.equal(isResetToken('xK9_L20mPaB-8qY1v7w5rT3uIoP9aZbC4dEfGhIjKl'), false);
  assert.equal(isResetToken('xK9_L20mPaB-8qY1v7w5rT3uIoP9aZbC4dEfGhIjK+M'), false);
  assert.equal(isResetToken(null), false);
});

test('syarat kata sandi: panjang minimal dan kecocokan konfirmasi', () => {
  const met = (a, b) => passwordRequirements(a, b).map((item) => item.met);
  assert.deepEqual(met('', ''), [false, false]);
  assert.deepEqual(met('1234567', '1234567'), [false, true]);
  assert.deepEqual(met('RahasiaKu2026', 'RahasiaKu20'), [true, false]);
  assert.deepEqual(met('RahasiaKu2026', 'RahasiaKu2026'), [true, true]);
  assert.deepEqual(met('x'.repeat(1025), 'x'.repeat(1025)), [false, true]);
});

test('error server dipetakan ke keadaan UI', () => {
  const failure = (code) => classifyResetFailure({ response: { data: { error: { code } } } });
  assert.equal(failure('INVALID_RESET_TOKEN').type, RESET_FAILURE.INVALID_TOKEN);
  assert.equal(failure('PASSWORD_POLICY_ERROR').type, RESET_FAILURE.POLICY);
  assert.match(failure('PASSWORD_POLICY_ERROR').message, /tanggal lahir/);
  assert.equal(failure('VALIDATION_ERROR').type, RESET_FAILURE.OTHER);
  assert.equal(classifyResetFailure(new Error('network')).type, RESET_FAILURE.OTHER);
});

test('form lupa kata sandi menampilkan kolom email, petunjuk, dan error server', () => {
  const html = render(ForgotPasswordForm, { pending: false, serverError: 'Terlalu banyak percobaan.', onSubmit: noop });
  assert.match(html, /Email terdaftar/);
  assert.match(html, /type="email"/);
  assert.match(html, /bukan NIM atau NIDN/);
  assert.match(html, /role="alert"[^>]*>Terlalu banyak percobaan\./);
  assert.match(html, /Kirim tautan reset/);
});

test('layar terkirim mengunci kirim ulang selama hitung mundur', () => {
  const waiting = render(ForgotPasswordSent, { cooldown: 42, pending: false, onResend: noop, onChangeEmail: noop });
  assert.match(waiting, /<button[^>]*disabled=""[^>]*>Kirim ulang \(0:42\)<\/button>/);
  assert.match(waiting, /Ganti email/);
  const ready = render(ForgotPasswordSent, { cooldown: 0, pending: false, onResend: noop, onChangeEmail: noop });
  assert.match(ready, />Kirim ulang<\/button>/);
  assert.doesNotMatch(ready, /disabled=""[^>]*>Kirim ulang<\/button>/);
});

test('form kata sandi baru menonaktifkan simpan sampai syarat terpenuhi dan menampilkan error kebijakan', () => {
  const html = render(ResetPasswordForm, { pending: false, policyError: 'Kata sandi tidak boleh berupa tanggal lahir Anda.',
    onPasswordChange: noop, onSubmit: noop });
  assert.equal((html.match(/type="password"/g) ?? []).length, 2);
  assert.equal((html.match(/aria-label="Tampilkan kata sandi"/g) ?? []).length, 2);
  assert.match(html, /<button type="submit" class="primary-button" disabled=""/);
  assert.match(html, /Minimal 8 karakter/);
  assert.match(html, /\(belum terpenuhi\)/);
  assert.match(html, /id="new-password-error"[^>]*>Kata sandi tidak boleh berupa tanggal lahir Anda\./);
});

test('header status memakai ikon bernada dan login menautkan halaman lupa kata sandi', () => {
  const Icon = ({ className }) => createElement('svg', { className });
  const header = render(AuthHeader, { eyebrow: 'Atur ulang kata sandi', title: 'Berhasil', icon: Icon, tone: 'success' });
  assert.match(header, /bg-green-100 text-green-800/);
  assert.match(header, /<h1[^>]*>Berhasil<\/h1>/);
  const login = render(LoginForm, { pending: false, serverError: '', onSubmit: noop });
  assert.match(login, /href="\/lupa-kata-sandi"[^>]*>\s*Lupa kata sandi\?/);
  assert.match(login, /Masuk ke Akun/);
});
