import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('Plus Jakarta Sans menimpa font saat atribut tipografi aplikasi terpasang', () => {
  const css = read('src/index.css');
  const rule = css.match(/:root\[data-typography="app"\]\s*{([^}]*)}/);
  assert.ok(rule, 'aturan tipografi aplikasi harus ada');
  assert.match(rule[1], /--font-sans:\s*"Plus Jakarta Sans"/);
  assert.match(css, /@theme\s*{[^}]*--font-sans:\s*"Inter"/s, 'font bawaan halaman publik/login tetap Inter');
  assert.match(css, /--font-display:\s*"Instrument Serif"/);
});

test('font Plus Jakarta Sans dan Instrument Serif dimuat dari Google Fonts', () => {
  const html = read('index.html');
  assert.match(html, /family=Plus\+Jakarta\+Sans:wght@400;500;600;700;800/);
  assert.match(html, /family=Instrument\+Serif:ital@1/);
  assert.match(html, /family=Inter:wght@400;500;600;700;800/);
});

test('AppShell memasang tipografi aplikasi untuk semua role', () => {
  const shell = read('src/layouts/AppShell.jsx');
  assert.match(shell, /useRoleTypography\('app'\)/);
  const hook = read('src/hooks/useRoleTypography.js');
  assert.match(hook, /document\.documentElement/);
  assert.match(hook, /delete root\.dataset\.typography/, 'atribut dilepas saat unmount');
});
