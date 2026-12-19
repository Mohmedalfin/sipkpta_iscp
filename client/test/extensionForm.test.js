import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { ExtensionChoicePicker, ExtensionResearchForm, ExtensionPreviousTopic } =
  loadBundled('client/test/entries/extensionFormEntry.jsx');
const render = (Component, props) => renderToStaticMarkup(createElement(Component, props));

test('pemilih jalur tetap radiogroup, menandai pilihan, dan menonaktifkan jalur yang tidak diizinkan', () => {
  const html = render(ExtensionChoicePicker, {
    allowed: ['BARU'], value: 'BARU', onChange() {}, reasons: { LANJUT: { message: 'Batas perpanjangan tercapai.' } },
  });
  assert.match(html, /role="radiogroup"/);
  const [lanjut, baru] = html.match(/<button[^>]*role="radio"[^>]*>[\s\S]*?<\/button>/g);
  assert.match(lanjut, /aria-checked="false"/);
  assert.match(lanjut, /disabled=""/);
  assert.match(lanjut, /Batas perpanjangan tercapai\./);
  assert.match(baru, /aria-checked="true"/);
  assert.doesNotMatch(baru, /disabled=""/);
});

test('jalur tanpa alasan dari server memakai pesan bawaan', () => {
  const html = render(ExtensionChoicePicker, { allowed: ['LANJUT'], value: 'LANJUT', onChange() {} });
  assert.match(html, /Jalur ini tidak tersedia untuk perpanjangan Anda\./);
});

test('form topik baru memuat tiga isian, nomor bagian, dan pesan error', () => {
  const html = render(ExtensionResearchForm, {
    stage: 'ISCP', form: { themeId: '', title: '', object: '' }, themes: [{ id: 1, nama_tema: 'SI' }],
    errors: { title: 'Judul wajib diisi', themeId: 'Pilih tema' }, onChange() {}, sectionNumber: 2,
  });
  assert.match(html, /Topik baru ISCP/);
  assert.match(html, /id="perpanjangan-tema"/);
  assert.match(html, /id="perpanjangan-judul"/);
  assert.match(html, /id="perpanjangan-objek"/);
  assert.match(html, />2</);
  assert.match(html, /Judul wajib diisi/);
  assert.match(html, /Pilih tema/);
});

test('form topik baru menonaktifkan seluruh isian saat disabled', () => {
  const html = render(ExtensionResearchForm, { stage: 'KP', form: { themeId: '', title: '', object: '' }, onChange() {}, disabled: true });
  assert.match(html, /<textarea[^>]*disabled=""/);
  assert.match(html, /<input[^>]*id="perpanjangan-objek"[^>]*disabled=""|<input[^>]*disabled=""[^>]*id="perpanjangan-objek"/);
});

test('topik yang dilanjutkan menampilkan judul, objek, proposal asal, dan nilai cadangan', () => {
  const full = render(ExtensionPreviousTopic, { stage: 'KP', title: 'Judul Lama', object: 'PT Honda', proposalName: 'asal.pdf' });
  for (const text of ['Topik KP yang dilanjutkan', 'Judul Lama', 'PT Honda', 'asal.pdf']) assert.match(full, new RegExp(text));
  const empty = render(ExtensionPreviousTopic, { stage: 'KP' });
  for (const text of ['Judul belum tersedia', 'Belum dicantumkan', 'Berkas belum tersedia']) assert.match(empty, new RegExp(text));
});
