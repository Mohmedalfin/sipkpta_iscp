import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { ReviewDecisionForm, ReviewHistory, ReviewTeamProgress } = loadBundled('client/test/entries/reviewProposalEntry.jsx');
const detail = (overrides = {}) => ({
  pengajuan_id: 1, review_saya: 'BELUM_DIREVIEW', status_pengajuan: 'DIAJUKAN', eligible_layak_bulk: true,
  versi_proposal: { id: 5, nomor_versi: 1 }, ...overrides,
});
const render = (element) => renderToStaticMarkup(element);

test('form review: dua pilihan radiogroup, catatan opsional untuk Layak, tombol hijau', () => {
  const html = render(createElement(ReviewDecisionForm, { detail: detail() }));
  assert.match(html, /role="radiogroup"/);
  assert.equal((html.match(/type="radio"/g) ?? []).length, 2);
  assert.match(html, /Tidak layak/);
  assert.match(html, /\(opsional\)/);
  assert.match(html, /bg-emerald-600/);
  assert.match(html, /Kirim hasil: Layak/);
  assert.doesNotMatch(html, /uppercase/);
});

test('form review: review yang sudah dikirim menampilkan pesan, bukan form', () => {
  const html = render(createElement(ReviewDecisionForm, { detail: detail({ review_saya: 'TIDAK_LAYAK' }) }));
  assert.doesNotMatch(html, /<form/);
  assert.match(html, /sudah dikirim/);
  assert.match(html, /Perlu revisi/);
});

test('riwayat telaah: terbaru di atas dengan chip Terkini, status, dan catatan', () => {
  const items = [
    { id: 1, putaran_ke: 1, hasil_review: 'TIDAK_LAYAK', catatan_reviewer: 'Lengkapi metode.', reviewed_at: '2026-12-18T08:21:00Z' },
    { id: 2, putaran_ke: 2, hasil_review: 'LAYAK', catatan_reviewer: '', reviewed_at: '2026-12-19T08:21:00Z' },
  ];
  const html = render(createElement(ReviewHistory, { items }));
  assert.ok(html.indexOf('Putaran ke-2') < html.indexOf('Putaran ke-1'));
  assert.equal((html.match(/Terkini/g) ?? []).length, 1);
  assert.match(html, /2 putaran/);
  assert.match(html, /Lengkapi metode\./);
  assert.match(html, /Tidak ada catatan tambahan/);
});

test('riwayat telaah kosong dan progres tim reviewer', () => {
  assert.match(render(createElement(ReviewHistory, { items: [] })), /Belum ada riwayat telaah/);
  const html = render(createElement(ReviewTeamProgress, { layak: 1, total: 2 }));
  assert.match(html, /dari 2 menyatakan layak/);
  assert.match(html, /role="progressbar"/);
});
