import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { BimbinganFormModal, AcademicStageProvider, QueryClient, QueryClientProvider } =
  loadBundled('client/test/entries/bimbinganFormEntry.jsx');

const render = (props) => renderToStaticMarkup(
  createElement(QueryClientProvider, { client: new QueryClient() },
    createElement(AcademicStageProvider, { stage: 'KP' },
      createElement(BimbinganFormModal, { isOpen: true, onClose() {}, pengajuanId: 1, ...props }))));

test('modal catat bimbingan memakai dua kolom tanpa ringkasan topik dan pembimbing', () => {
  const html = render({});
  assert.match(html, /Pelaksanaan bimbingan/);
  assert.match(html, /Ringkasan materi/);
  assert.match(html, /0 \/ 3 berkas/);
  assert.match(html, /Tatap muka \(offline\)/);
  assert.match(html, /Daring \(online\)/);
  assert.match(html, /Kirim ke Pembimbing/);
  assert.doesNotMatch(html, /Dosen Pembimbing KP|Topik Kerja Praktik/);
  assert.doesNotMatch(html, /uppercase tracking-wider text-muted">\s*1\./);
});

test('mode revisi menampilkan arahan pembimbing dan tombol kirim revisi', () => {
  const html = render({ mode: 'revision', initialData: { id: 5, nomor_sesi: 2, jenis_bimbingan: 'OFFLINE', ringkasan: 'x',
    catatan_pembimbing_terakhir: 'Perbaiki bab 2' } });
  assert.match(html, /Perbaiki bab 2/);
  assert.match(html, /Kirim Revisi ke Pembimbing/);
});
