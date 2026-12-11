import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPasswordResetEmail } from '../src/services/password-reset-email.js';

const token = 'xK9_L20mPaB-8qY1v7w5rT3uIoP9aZbC4dEfGhIjKlM';

test('email reset memuat tautan bertoken pada versi HTML dan teks', () => {
  const email = buildPasswordResetEmail({
    resetUrl: new URL('https://sipkita.example.test/atur-ulang-kata-sandi?sumber=email'),
    token,
    expiresMinutes: 15,
  });
  const link = `https://sipkita.example.test/atur-ulang-kata-sandi?sumber=email&token=${token}`;
  assert.equal(email.subject, 'Atur ulang kata sandi akun SIPKITA');
  assert.equal(email.text.includes(link), true);
  assert.equal(email.html.includes(`href="${link.replace('&', '&amp;')}"`), true);
  assert.equal(email.html.includes('Atur ulang kata sandi</a>'), true);
  assert.match(email.html, /<b>15 menit<\/b>/);
  assert.match(email.text, /15 menit/);
});

test('tanpa PASSWORD_RESET_URL email tetap mengirim token untuk development', () => {
  const email = buildPasswordResetEmail({ resetUrl: null, token, expiresMinutes: 10 });
  assert.equal(email.text.includes(`Token reset: ${token}`), true);
  assert.equal(email.html.includes(token), true);
  assert.equal(email.html.includes('<a href='), false);
  assert.match(email.html, /Token berlaku <b>10 menit<\/b>/);
});

test('nilai dinamis di-escape pada HTML', () => {
  const email = buildPasswordResetEmail({ resetUrl: null, token: '<script>"x"</script>', expiresMinutes: 15 });
  assert.equal(email.html.includes('<script>'), false);
  assert.equal(email.html.includes('&lt;script&gt;&quot;x&quot;&lt;/script&gt;'), true);
});
