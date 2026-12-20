import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';
import { fetchAllPages } from '../src/utils/fetchAllPages.js';
import { extensionTotal, runningPeriodSchedule, sumKaprodiStages, toKaprodiStage, toReviewerLoad,
  toSupervisorQuota } from '../src/utils/kaprodiDashboard.js';

const {
  MemoryRouter, ExtensionStatusPanel, KaprodiDashboardStages, KaprodiDashboardSummary, KaprodiScheduleStrip,
  ReviewerLoadPanel, SupervisorQuotaPanel,
} = loadBundled('client/test/entries/kaprodiDashboardEntry.jsx');

const NOW = new Date('2026-12-19T03:00:00Z');
const jadwal = (status_jadwal, buka, tutup) => ({ status_jadwal, tanggal_buka: buka + 'T07:00:00.000+07:00', tanggal_tutup: tutup + 'T23:59:00.000+07:00' });
const periods = (schedule) => [{ id: 9, jadwal: null }, { id: 1, jadwal: schedule }];
const stage = (code, { total, review, sup, ext, rs, ds }) => toKaprodiStage(code, {
  reviewer: { pagination: { total }, summary: review }, supervisor: { summary: sup }, extension: { summary: ext },
  reviewSchedule: runningPeriodSchedule(rs, 1, NOW), dispositionSchedule: runningPeriodSchedule(ds, 1, NOW),
});
const kp = stage('KP', { total: 18, review: { BELUM_DITUGASKAN: 6, DALAM_REVIEW: 4, REVIEW_SELESAI: 8, ACC: 5 },
  sup: { BELUM_SIAP: 4, SIAP_DITETAPKAN: 2, SUDAH_DITETAPKAN: 6 }, ext: { total: 4, PERLU_DIPERIKSA: 2, MENUNGGU_REVIEWER: 1, SIAP_ACC: 1 },
  rs: periods(jadwal('DIBUKA', '2026-12-03', '2026-12-24')), ds: periods(jadwal('BELUM_DIBUKA', '2026-12-25', '2026-12-31')) });
const iscp = stage('ISCP', { total: 20, review: { BELUM_DITUGASKAN: 5, DALAM_REVIEW: 6, REVIEW_SELESAI: 9 },
  sup: { BELUM_SIAP: 6, SIAP_DIWARISKAN: 1, PERLU_PENETAPAN_MANUAL: 3, SUDAH_DITETAPKAN: 5 },
  ext: { total: 3, PERLU_DIPERIKSA: 1, MENUNGGU_REVIEWER: 1, SIAP_ACC: 1 },
  rs: periods(jadwal('DIBUKA', '2026-12-08', '2027-01-31')), ds: periods(null) });
const ta = toKaprodiStage('TA', {});
const both = [kp, iscp];
const render = (element) => renderToStaticMarkup(createElement(MemoryRouter, null, element));

test('tahap: pipeline reviewer, review, dan pembimbing dari ringkasan server', () => {
  assert.deepEqual([kp.total, kp.belumReviewer, kp.reviewerDitugaskan, kp.reviewSelesai], [18, 6, 12, 8]);
  assert.deepEqual([kp.pembimbingDitetapkan, kp.lolosReview], [6, 8]);
  assert.deepEqual([iscp.pembimbingDitetapkan, iscp.lolosReview], [5, 9]);
  assert.deepEqual(kp.extension, { total: 4, periksa: 2, menunggu: 1, siap: 1 });
  assert.equal(ta.total, undefined);
  assert.equal(ta.extension, undefined);
});

test('jadwal periode berjalan: terbuka, belum dibuka, dan belum dikonfigurasi', () => {
  assert.equal(kp.reviewSchedule.label, 'Sisa 5 hari');
  assert.equal(kp.reviewSchedule.urgent, true);
  assert.equal(kp.dispositionSchedule.label, 'Dibuka 6 hari lagi');
  assert.equal(iscp.dispositionSchedule.state, 'NONE');
  assert.equal(runningPeriodSchedule(undefined, 1, NOW), undefined);
  assert.equal(runningPeriodSchedule([], null, NOW), undefined);
});

test('jadwal semester berikutnya yang sudah dibuka ditampilkan lengkap dengan jam dan label periode', () => {
  const configured = [
    { id: 2, tahun_ajaran: '2026/2027', semester: 'GENAP', status_periode: 'AKTIF',
      jadwal: jadwal('DIBUKA', '2026-12-15', '2026-12-31') },
    { id: 1, tahun_ajaran: '2026/2027', semester: 'GANJIL', status_periode: 'AKTIF', jadwal: null },
  ];
  const dispositionSchedule = runningPeriodSchedule(configured, 1, NOW);
  const html = render(createElement(KaprodiScheduleStrip, {
    period: configured[1], periodReady: true, stages: [{ ...kp, dispositionSchedule }],
  }));
  assert.match(html, /15 Des 2026,? 07.00/);
  assert.match(html, /31 Des 2026,? 23.59 WIB/);
  assert.match(html, /2026\/2027 Genap/);

  const withCurrent = [configured[0], { ...configured[1], jadwal: jadwal('DIBUKA', '2026-12-17', '2026-12-20') }];
  assert.equal(runningPeriodSchedule(withCurrent, 1, NOW).periodLabel, '2026/2027 Genap');
  const upcoming = { ...configured[0], jadwal: jadwal('BELUM_DIBUKA', '2026-12-25', '2026-12-31') };
  const current = runningPeriodSchedule([upcoming, withCurrent[1]], 1, NOW);
  assert.equal(current.tanggalBuka, withCurrent[1].jadwal.tanggal_buka);
  assert.equal(current.periodLabel, undefined);
});

test('jumlah lintas tahap bernilai null bila ada tahap yang datanya belum tersedia', () => {
  assert.equal(sumKaprodiStages(both, (item) => item.belumReviewer), 11);
  assert.equal(sumKaprodiStages([kp, ta], (item) => item.belumReviewer), null);
  assert.equal(extensionTotal(kp), 4);
  assert.equal(extensionTotal(ta), undefined);
});

test('beban reviewer: urut terbesar, dibatasi, dan rata-rata dari semua dosen', () => {
  const items = [['A', 2], ['B', 9], ['C', 7], ['D', 6], ['E', 4], ['F', 0]].map(([nama, jumlah], id) =>
    ({ id, nama_lengkap: nama, jumlah_penugasan_aktif: jumlah }));
  const load = toReviewerLoad(items, 4);
  assert.deepEqual(load.rows.map((row) => row.nama), ['B', 'C', 'D', 'E']);
  assert.deepEqual([load.max, load.count, load.average], [9, 6, 4.7]);
  assert.equal(toReviewerLoad(undefined, 4), undefined);
});

test('kuota pembimbing: hanya batas yang diatur, terpenuhi tidak melebihi batas, urut paling penuh', () => {
  const items = [{ id: 1, nama_lengkap: 'A', batas_manual: 10, terpakai: 10 }, { id: 2, nama_lengkap: 'B', batas_manual: 10, terpakai: 4 },
    { id: 3, nama_lengkap: 'C', batas_manual: 10, terpakai: 12 }, { id: 4, nama_lengkap: 'D', batas_manual: null, terpakai: 3 }];
  const quota = toSupervisorQuota(items, 3);
  assert.deepEqual(quota.rows.map((row) => row.nama), ['C', 'A', 'B']);
  assert.deepEqual([quota.capacity, quota.used, quota.free, quota.full, quota.percent, quota.unconfigured], [30, 24, 6, 2, 80, 1]);
});

test('fetchAllPages menggabungkan semua halaman dan membatasi jumlah halaman', async () => {
  const calls = [];
  const items = await fetchAllPages(async (page) => { calls.push(page); return { items: [page], pagination: { total_pages: 3 } }; });
  assert.deepEqual(items, [1, 2, 3]);
  const capped = await fetchAllPages(async (page) => ({ items: [page], pagination: { total_pages: 99 } }));
  assert.equal(capped.length, 10);
});

test('strip jadwal, ringkasan, dan kartu tahap', () => {
  const strip = render(createElement(KaprodiScheduleStrip, { period: { tahun_ajaran: '2026/2027', semester: 'GANJIL' }, periodReady: true, stages: [kp, iscp, ta] }));
  for (const text of ['2026/2027 Ganjil', 'Review proposal', 'Disposisi pembimbing', 'Sisa 5 hari', '24 Des 2026', 'Dibuka 6 hari lagi', 'Belum dijadwalkan', 'Data belum tersedia']) assert.ok(strip.includes(text), text);
  const summary = render(createElement(KaprodiDashboardSummary, { stages: both }));
  for (const text of ['Total pengajuan', 'KP 18 · ISCP 20', '>11<', 'dari 17 yang lolos review', '>7<']) assert.ok(summary.includes(text), text);
  assert.match(render(createElement(KaprodiDashboardSummary, { stages: [kp, ta] })), /Data belum tersedia/);
  const cards = render(createElement(KaprodiDashboardStages, { stages: both }));
  for (const text of ['12 dari 18', '8 dari 12', '6 dari 8', '4 permohonan', 'href="/kaprodi/penugasan-reviewer?tahap=ISCP"']) assert.ok(cards.includes(text), text);
});

test('panel kapasitas: beban tanpa batas, kuota dengan batas, dan komposisi perpanjangan', () => {
  const load = toReviewerLoad([{ id: 1, nama_lengkap: 'Sari', jumlah_penugasan_aktif: 9 }, { id: 2, nama_lengkap: 'Budi', jumlah_penugasan_aktif: 3 }], 4);
  const loadHtml = render(createElement(ReviewerLoadPanel, { load }));
  for (const text of ['Tidak ada batas kuota', '9 <span', 'Rata-rata 6 penugasan per dosen']) assert.ok(loadHtml.includes(text), text);
  assert.ok(!/dari \d+ penugasan/.test(loadHtml));
  assert.match(render(createElement(ReviewerLoadPanel, { load: undefined, loading: true })), /Memuat data/);
  const quota = toSupervisorQuota([{ id: 1, nama_lengkap: 'Rina', batas_manual: 10, terpakai: 10 }, { id: 2, nama_lengkap: 'Fajar', batas_manual: 10, terpakai: 4 }], 3);
  const quotaHtml = render(createElement(SupervisorQuotaPanel, { quota }));
  for (const text of ['70% kuota terisi', '14 dari 20 kuota terisi', '10/10 · Penuh', '4/10 · Sisa 6']) assert.ok(quotaHtml.includes(text), text);
  assert.match(render(createElement(SupervisorQuotaPanel, { quota: toSupervisorQuota([], 3) })), /Belum ada batas kuota/);
  const extension = render(createElement(ExtensionStatusPanel, { stages: [kp, iscp, ta] }));
  for (const text of ['4 permohonan', 'Perlu diperiksa', 'Menunggu reviewer', 'Siap ACC', 'Data belum tersedia', 'bg-amber-500']) assert.ok(extension.includes(text), text);
});
