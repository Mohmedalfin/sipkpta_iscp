import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { GuidanceReviewDecision, BimbinganHistory } = loadBundled('client/test/entries/bimbinganDetailEntry.jsx');

const review = (overrides = {}) => ({
  decision: 'TERVALIDASI', setDecision() {}, catatan: '', setCatatan() {}, submitting: false, submitError: '',
  reviewedVersion: 1, currentVersion: 1, isReviewCurrent: true, reviewCurrentVersion() {}, handleSubmitDecision() {},
  ...overrides,
});
const render = (props) => renderToStaticMarkup(createElement(GuidanceReviewDecision, {
  detail: { boleh_validasi: true, status_bimbingan: 'MENUNGGU_VALIDASI' }, isPendingReview: true, onClose() {}, review: review(), ...props,
}));

test('form keputusan: tiga opsi dalam radiogroup, catatan opsional saat menyetujui', () => {
  const html = render();
  assert.match(html, /role="radiogroup"/);
  for (const label of ['Setujui', 'Perbaikan', 'Tolak sesi']) assert.match(html, new RegExp(label));
  assert.equal((html.match(/name="supervisor-decision"/g) ?? []).length, 3);
  assert.match(html, /Catatan untuk mahasiswa <span[^>]*>\(opsional\)/);
  assert.match(html, /Validasi sesi ini/);
  assert.doesNotMatch(html, /uppercase/);
});

test('form keputusan: perbaikan mewajibkan catatan dan menonaktifkan kirim saat kosong', () => {
  const html = render({ review: review({ decision: 'PERLU_PERBAIKAN' }) });
  assert.match(html, /\(wajib diisi\)/);
  assert.match(html, /Kirim arahan revisi/);
  assert.match(html, /<button type="submit" disabled=""/);
});

test('form keputusan: tombol kirim aktif bila catatan terisi dan versi terkini ditinjau', () => {
  const html = render({ review: review({ decision: 'DITOLAK', catatan: 'Sesi tidak sesuai jadwal.' }) });
  assert.doesNotMatch(html, /<button type="submit" disabled=""/);
  assert.match(html, /Tolak sesi bimbingan/);
});

test('peringatan versi berubah muncul bila materi bukan versi yang ditinjau', () => {
  const html = render({ review: review({ reviewedVersion: 1, currentVersion: 2, isReviewCurrent: false }) });
  assert.match(html, /Materi berubah ke versi 2/);
  assert.match(html, /<button type="submit" disabled=""/);
});

test('keputusan tersimpan menggantikan form dan tidak menduplikasi catatan', () => {
  const html = render({
    isPendingReview: false,
    detail: { status_bimbingan: 'PERLU_PERBAIKAN', diperiksa_at: '2026-12-18T05:06:00Z', catatan_pembimbing_terakhir: 'Perjelas hasil pengujian.' },
  });
  assert.match(html, /Keputusan tersimpan/);
  assert.match(html, /Perlu perbaikan/);
  assert.match(html, /Catatan tampil di riwayat sesi/);
  assert.doesNotMatch(html, /Perjelas hasil pengujian/);
  assert.doesNotMatch(html, /<form/);
});

test('riwayat tanpa onDownload menampilkan lampiran sebagai chip statis', () => {
  const html = renderToStaticMarkup(createElement(BimbinganHistory, {
    title: 'Riwayat sesi', bare: true,
    items: [{ id: 1, aksi: 'KIRIM', versi_pengiriman: 1, created_at: '2026-12-18T05:03:00Z',
      lampiran_bimbingan: [{ id: 5, nama_file_asli: 'materi.pdf', ukuran_bytes: 613 }] }],
  }));
  assert.match(html, /Riwayat sesi/);
  assert.match(html, /materi\.pdf/);
  assert.doesNotMatch(html, /<button/);
});
