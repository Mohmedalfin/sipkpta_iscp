import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pageTitle } from '../src/utils/pageTitle.js';

test('judul tab mengikuti halaman dan nama sistem', () => {
  assert.equal(pageTitle('/login'), 'Masuk — SIPKITA UTY');
  assert.equal(pageTitle('/mahasiswa/pengajuan/kp/'), 'Pengajuan KP — SIPKITA UTY');
  assert.equal(pageTitle('/pembimbing/bimbingan-kp/mahasiswa/87'), 'Detail Bimbingan KP — SIPKITA UTY');
  assert.equal(pageTitle('/pembimbing/bimbingan-ta/antrean'), 'Antrean Validasi TA — SIPKITA UTY');
  assert.equal(pageTitle('/kaprodi/penugasan-reviewer/beban/3'), 'Beban Reviewer — SIPKITA UTY');
  assert.equal(pageTitle('/'), 'SIPKITA UTY');
});

test('setiap menu pada sidebar mempunyai judul halaman', () => {
  // navigation.js mengimpor ikon JSX, jadi path menu dibaca dari teks sumbernya.
  const source = readFileSync(new URL('../src/config/navigation.js', import.meta.url), 'utf8');
  const paths = [...source.matchAll(/\bto: '([^'?]+)/g)].map((match) => match[1]);
  assert.ok(paths.length > 30);
  assert.deepEqual(paths.filter((path) => pageTitle(path) === 'SIPKITA UTY'), []);
});

test('index.html memakai nama sistem dan logo UTY', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<title>SIPKITA UTY<\/title>/);
  assert.match(html, /rel="icon" type="image\/png" href="\/favicon.png"/);
});
