import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';
import { nearestDeadlineStage, pendingReviewTasks, reviewScheduleView, reviewerInitials, sumReviewerStages,
  toReviewerStage } from '../src/utils/reviewerDashboard.js';

const {
  MemoryRouter, ReviewerDashboardFocus, ReviewerDashboardProgress, ReviewerDashboardQueue, ReviewerDashboardSummary,
  ReviewerScheduleStrip,
} = loadBundled('client/test/entries/reviewerDashboardEntry.jsx');

const NOW = new Date('2026-12-19T03:00:00Z');
const jadwal = (status_jadwal, buka, tutup) => ({ periode_akademik_id: 1, status_jadwal,
  tanggal_buka: buka + 'T00:00:00+07:00', tanggal_tutup: tutup + 'T23:59:00+07:00' });
const item = (id, nama, review, at) => ({ pengajuan_id: id, review_saya: review, judul: 'Judul ' + nama,
  mahasiswa: { nim: '5999' + id, nama_lengkap: nama }, versi_proposal: { nomor_versi: 2 }, proposal_updated_at: at });
const kp = toReviewerStage('KP', { summary: { BELUM_DIREVIEW: 2, LAYAK: 1, TIDAK_LAYAK: 1 },
  jadwal_review: jadwal('DIBUKA', '2026-12-03', '2026-12-24'),
  items: [item(1, 'Rizky Pratama', 'BELUM_DIREVIEW', '2026-12-18T02:00:00Z'), item(2, 'Aulia Rahma', 'LAYAK', '2026-12-10T02:00:00Z'),
    item(3, 'Nadia Putri', 'BELUM_DIREVIEW', '2026-12-12T02:00:00Z'), item(4, 'Budi', 'TIDAK_LAYAK', '2026-12-01T02:00:00Z')] }, NOW);
const iscp = toReviewerStage('ISCP', { summary: { BELUM_DIREVIEW: 1, LAYAK: 0, TIDAK_LAYAK: 0 },
  jadwal_review: jadwal('DIBUKA', '2026-12-08', '2027-01-31'),
  items: [item(5, 'Salsabila Nur', 'BELUM_DIREVIEW', '2026-12-17T02:00:00Z')] }, NOW);
const ta = toReviewerStage('TA', { summary: { BELUM_DIREVIEW: 0, LAYAK: 0, TIDAK_LAYAK: 0 },
  jadwal_review: jadwal('BELUM_DIBUKA', '2027-01-05', '2027-01-19'), items: [] }, NOW);
const empty = toReviewerStage('KP', undefined, NOW);
const all = [kp, iscp, ta];
const render = (element) => renderToStaticMarkup(createElement(MemoryRouter, null, element));

test('jadwal dibuka: sisa hari, kemajuan, dan penanda mendesak 7 hari terakhir', () => {
  const view = reviewScheduleView(jadwal('DIBUKA', '2026-12-03', '2026-12-24'), NOW);
  assert.deepEqual([view.state, view.daysLeft, view.urgent, view.label], ['OPEN', 5, true, 'Sisa 5 hari']);
  assert.equal(view.percent, 76);
  assert.equal(reviewScheduleView(jadwal('DIBUKA', '2026-12-08', '2027-01-31'), NOW).urgent, false);
  assert.equal(reviewScheduleView(jadwal('DIBUKA', '2026-12-08', '2026-12-19'), NOW).label, 'Hari terakhir');
});

test('jadwal belum dibuka, ditutup, nonaktif, dan belum dikonfigurasi', () => {
  assert.equal(reviewScheduleView(jadwal('BELUM_DIBUKA', '2027-01-05', '2027-01-19'), NOW).label, 'Dibuka 17 hari lagi');
  assert.equal(reviewScheduleView(jadwal('DITUTUP', '2026-11-01', '2026-11-30'), NOW).label, 'Sudah ditutup');
  assert.equal(reviewScheduleView(jadwal('NONAKTIF', '2026-11-01', '2026-11-30'), NOW).state, 'INACTIVE');
  assert.equal(reviewScheduleView(null, NOW).state, 'NONE');
});

test('tahap: hitungan, progres, dan antrean hanya memuat proposal yang belum direview', () => {
  assert.deepEqual([kp.belum, kp.layak, kp.tidakLayak, kp.total, kp.dinilai], [2, 1, 1, 4, 2]);
  assert.deepEqual(kp.tasks.map((task) => task.nama), ['Rizky Pratama', 'Nadia Putri']);
  assert.equal(kp.tasks[0].to, '/reviewer/review-kp');
  assert.equal(empty.ready, false);
  assert.equal(empty.total, undefined);
  assert.equal(sumReviewerStages(all, 'belum'), 3);
  assert.equal(sumReviewerStages([kp, empty], 'belum'), null);
});

test('antrean lintas tahap urut terbaru dan dapat disaring per tahap', () => {
  assert.deepEqual(pendingReviewTasks(all).map((task) => task.nama), ['Rizky Pratama', 'Salsabila Nur', 'Nadia Putri']);
  assert.deepEqual(pendingReviewTasks(all, 'ISCP').map((task) => task.nama), ['Salsabila Nur']);
});

test('batas terdekat: hanya jadwal terbuka yang masih punya proposal belum direview', () => {
  assert.equal(nearestDeadlineStage(all).code, 'KP');
  assert.equal(nearestDeadlineStage([ta, empty]), null);
  assert.equal(reviewerInitials('Rizky Pratama'), 'RP');
});

test('strip jadwal menampilkan tiga tahap dengan status berupa teks', () => {
  const html = render(createElement(ReviewerScheduleStrip, { stages: all }));
  for (const text of ['KP', 'ISCP', 'TA', 'Sisa 5 hari', 'Dibuka 17 hari lagi', 'Belum dibuka', 'bg-amber-500']) assert.ok(html.includes(text), text);
  assert.match(html, /role="progressbar"/);
  const partial = render(createElement(ReviewerScheduleStrip, { stages: [kp, iscp, empty] }));
  assert.match(partial, /belum dapat ditampilkan/);
});

test('ringkasan, fokus, dan progres', () => {
  const summary = render(createElement(ReviewerDashboardSummary, { stages: all }));
  for (const text of ['Total ditugaskan', 'KP 4 · ISCP 1 · TA 0', '>3<', 'Perlu telaah Anda']) assert.ok(summary.includes(text), text);
  const focus = render(createElement(ReviewerDashboardFocus, { stages: all }));
  assert.match(focus, /3 proposal belum direview\. Batas terdekat: KP/);
  assert.match(focus, /href="\/reviewer\/review-kp"/);
  assert.match(render(createElement(ReviewerDashboardFocus, { stages: [ta] })), /Tidak ada proposal yang menunggu/);
  const progress = render(createElement(ReviewerDashboardProgress, { stages: all }));
  assert.ok(progress.includes('2 dari 4 dinilai') && progress.includes('0 dari 0 dinilai'));
});

test('antrean: baris proposal, tab tahap, dan keadaan data belum siap', () => {
  const html = render(createElement(ReviewerDashboardQueue, { stages: all }));
  for (const text of ['Rizky Pratama', 'Judul Salsabila Nur', 'Proposal versi 2', 'Semua 3', 'KP 2']) assert.ok(html.includes(text), text);
  assert.ok(!html.includes('Aulia Rahma'));
  assert.match(render(createElement(ReviewerDashboardQueue, { stages: [kp, iscp, empty] })), /belum dapat ditampilkan/);
  assert.match(render(createElement(ReviewerDashboardQueue, { stages: [ta, { ...ta, code: 'KP' }, { ...ta, code: 'ISCP' }] })), /Tidak ada proposal yang menunggu review/);
});
