import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { attemptSummary, defaultAttempt, emptyStageNote, filterHistoryEvents, historyActor, historyEventText,
  reviewerFact } from '../src/utils/riwayatAkademik.js';
import { ACADEMIC_HISTORY_QUERY, isRealtimeQuery } from '../src/services/realtimeQueries.js';
import { loadBundled } from './helpers/bundleRender.js';

const periods = [{ id: 1, tahun_ajaran: '2025/2026', semester: 'GANJIL', is_berjalan: false },
  { id: 2, tahun_ajaran: '2026/2027', semester: 'GANJIL', is_berjalan: true }];
const attempt = (extra) => ({ id: 1, tahap: 'KP', jenis: 'REGULER', periode_id: 1, status: 'SELESAI', judul: 'Judul KP',
  judul_sebelumnya: null, pembimbing: 'Budi', reviewer: ['Ratna'], tanpa_review: false,
  bimbingan: { tervalidasi: 10, minimal: 8 }, proposal_dokumen_id: 3, selesai_at: '2026-06-24T03:00:00Z', ...extra });
const running = attempt({ id: 2, tahap: 'ISCP', periode_id: 2, status: 'BERJALAN', judul: 'Judul ISCP', reviewer: [],
  bimbingan: { tervalidasi: 4, minimal: 8 }, proposal_dokumen_id: null, selesai_at: null });
const events = [
  { id: 'bimbingan-1', waktu: '2026-12-02T03:00:00Z', kode: 'BIMBINGAN_DIVALIDASI', urutan: 4, tahap: 'ISCP',
    jenis_pengajuan: 'REGULER', oleh: { peran: 'PEMBIMBING', nama: 'Ratna' } },
  { id: 'status-1', waktu: '2026-11-12T03:00:00Z', kode: 'DISETUJUI', tahap: 'ISCP', jenis_pengajuan: 'PERPANJANGAN',
    oleh: { peran: 'ADMIN_PRODI', nama: null } },
];

test('ringkasan, catatan tahap kosong, dan pilihan awal mengikuti status pengajuan', () => {
  assert.equal(attemptSummary(running), '4 dari 8 bimbingan');
  assert.equal(attemptSummary(attempt()), '10 bimbingan');
  assert.equal(attemptSummary({ status: 'DIPROSES' }), 'Menunggu keputusan');
  assert.equal(emptyStageNote('KP', []), 'Belum ada pengajuan.');
  assert.equal(emptyStageNote('TA', [running]), 'Terbuka setelah penyelesaian ISCP disetujui pembimbing.');
  assert.equal(emptyStageNote('ISCP', [attempt()]), 'Belum ada pengajuan.');
  assert.equal(defaultAttempt([attempt(), running]).id, 2);
  assert.equal(reviewerFact({ reviewer: [], tanpa_review: true }), 'Tanpa review (perpanjangan)');
});

test('kejadian diberi teks, pelaku, dan filter tahap serta bimbingan', () => {
  assert.equal(historyEventText(events[0]), 'Bimbingan ke-4 divalidasi');
  assert.equal(historyEventText(events[1]), 'Perpanjangan disetujui');
  assert.equal(historyActor(events[0].oleh), 'Ratna');
  assert.equal(historyActor(events[1].oleh), 'Admin Prodi');
  assert.deepEqual(filterHistoryEvents(events, { stage: null, withGuidance: false }).map(({ id }) => id), ['status-1']);
  assert.equal(filterHistoryEvents(events, { stage: 'ISCP', withGuidance: true }).length, 2);
  assert.equal(filterHistoryEvents(events, { stage: 'KP', withGuidance: true }).length, 0);
});

test('halaman menampilkan lintasan, rincian pengajuan berjalan, dan catatan tanpa bimbingan', async () => {
  const { HistoryContent, MemoryRouter } = await loadBundled('client/test/entries/riwayatAkademikEntry.jsx');
  const render = (history) => renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(HistoryContent, { history })));
  const html = render({ periode: periods, pengajuan: [running, attempt()], kejadian: events });
  assert.match(html, /Lintasan tahap/);
  assert.match(html, /2026\/2027 Ganjil · berjalan/);
  assert.match(html, /aria-pressed="true"[^>]*>[\s\S]*?Reguler · Berjalan/);
  assert.match(html, /Judul ISCP/);
  assert.match(html, /Terbuka setelah penyelesaian ISCP disetujui pembimbing\./);
  assert.match(html, /Perpanjangan disetujui/);
  assert.doesNotMatch(html, /Bimbingan ke-4 divalidasi/);
  assert.match(html, /role="switch" aria-checked="false"/);

  const empty = render({ periode: [], pengajuan: [], kejadian: [] });
  assert.match(empty, /Riwayat Akademik Belum Tersedia/);
  assert.match(empty, /<img[^>]+alt=""/);
  assert.match(empty, /href="\/mahasiswa\/dashboard"/);
  assert.match(empty, /href="\/mahasiswa\/pengajuan\/kp"/);
});

test('riwayat disegarkan oleh perubahan pengajuan dan bimbingan', () => {
  assert.equal(isRealtimeQuery([ACADEMIC_HISTORY_QUERY], [{ type: 'bimbingan.updated', tahap: 'TA' }]), true);
  assert.equal(isRealtimeQuery([ACADEMIC_HISTORY_QUERY], [{ type: 'pengajuan.administration.updated' }]), true);
  assert.equal(isRealtimeQuery([ACADEMIC_HISTORY_QUERY], [{ type: 'notifikasi.updated' }]), false);
});
