import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { PembimbingBimbinganTable } = loadBundled('client/test/entries/bimbinganDetailEntry.jsx');

const item = (id, overrides = {}) => ({
  id, pengajuan_id: id, status_bimbingan: 'MENUNGGU_VALIDASI', jenis_bimbingan: 'ONLINE', versi_pengiriman_terakhir: 1,
  ringkasan: `Ringkasan sesi ${id}`, catatan_pembimbing_terakhir: null, pengajuan: { mahasiswa: { nama_lengkap: 'Ani', nim: '1' } },
  ...overrides,
});
const render = (props) => renderToStaticMarkup(createElement(PembimbingBimbinganTable, { items: [], ...props }));

test('catatan pembimbing tampil di kolom sendiri, terpisah dari ringkasan materi', () => {
  const html = render({ items: [item(1, { status_bimbingan: 'PERLU_PERBAIKAN', catatan_pembimbing_terakhir: 'Perjelas hasil pengujian.' })] });
  assert.match(html, /Catatan Anda<\/th>/);
  const cells = html.split('<td');
  const summaryCell = cells.find((cell) => cell.includes('Ringkasan sesi 1'));
  const noteCell = cells.find((cell) => cell.includes('Perjelas hasil pengujian.'));
  assert.ok(summaryCell && noteCell && summaryCell !== noteCell, 'ringkasan dan catatan berada di sel berbeda');
  assert.doesNotMatch(summaryCell, /Perjelas hasil pengujian/);
  assert.doesNotMatch(html, /Catatan Anda:/);
  assert.doesNotMatch(html, /bg-amber-50\/80/);
});

test('sesi tanpa catatan menampilkan tanda kosong beraksesibilitas', () => {
  const html = render({ items: [item(2)] });
  assert.match(html, /aria-label="Belum ada catatan"/);
});

test('jumlah kolom header, baris, skeleton, dan status kosong konsisten (8 kolom)', () => {
  const head = render({ items: [item(3)] }).match(/<th /g).length;
  assert.equal(head, 8);
  assert.equal(render({ items: [item(3)] }).split('<tr').length - 1, 2);
  assert.match(render({ items: [], error: 'Gagal' }), /colSpan="8"|colspan="8"/i);
});
