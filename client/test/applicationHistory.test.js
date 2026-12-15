import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildApplicationHistory } from '../src/utils/applicationHistory.js';
import { loadBundled } from './helpers/bundleRender.js';

const events = [
  { id: '1', jenis_status: 'PENGAJUAN', status_sesudah: 'DRAFT', created_at: '2026-12-15T06:30:00Z' },
  { id: '10', jenis_status: 'BERKAS', status_sesudah: 'BELUM_OK', catatan: 'Unggah ulang proposal.', created_at: '2026-12-15T06:45:00Z' },
  { id: '9', jenis_status: 'PENGAJUAN', status_sesudah: 'DIAJUKAN', created_at: '2026-12-15T06:45:00Z' },
];
const review = [{
  reviewer: { nama_lengkap: 'Reviewer QA' },
  riwayat: [{ id: '1', hasil_review: 'TIDAK_LAYAK', reviewed_at: '2026-12-15T07:15:00Z', catatan_reviewer: 'Perjelas metode.' }],
}];

test('status dan putaran review disusun terbaru dahulu, termasuk saat dua status punya waktu sama', () => {
  const history = buildApplicationHistory(events, review);
  assert.deepEqual(history.map(({ key }) => key), ['review-1', 'status-10', 'status-9', 'status-1']);
  assert.equal(history[0].actor, 'Reviewer QA');
  assert.equal(history[0].note, 'Perjelas metode.');
  assert.equal(history[1].title, 'Admin Prodi meminta perbaikan berkas');
  assert.equal(history[2].title, 'Pengajuan dikirim');
});

test('panel menampilkan tiga kejadian, waktu Jakarta, dan tombol memperluas riwayat', () => {
  const { ApplicationHistory } = loadBundled('client/src/components/mahasiswa/pengajuan-bersama/ApplicationHistory.jsx');
  const html = renderToStaticMarkup(createElement(ApplicationHistory, { events, assignments: review }));
  assert.equal((html.match(/<li /g) ?? []).length, 3);
  assert.match(html, /14\.15 WIB/);
  assert.match(html, /Tampilkan lebih banyak/);
  assert.match(html, /Unggah ulang proposal\./);
  assert.doesNotMatch(html, /Draf dibuat|role="dialog"/);
  assert.match(renderToStaticMarkup(createElement(ApplicationHistory)), /Belum ada riwayat/);
});
