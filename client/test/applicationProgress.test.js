import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled, normalizeMarkup, withFrozenNow } from './helpers/bundleRender.js';
import { KP_PROGRESS_CASES } from './fixtures/kpProgressCases.js';
import {
  buildProgressSteps, effectiveSchedule, needsAdminRevision, resolveStatusConfig,
  resolveStepStatuses, STEP_STATUS, summarizeReviews, summarizeSchedule,
} from '../src/utils/applicationProgress.js';

const readGolden = (name) => readFileSync("client/test/fixtures/kp-progress-golden/" + name + ".html", "utf8")
  .replace(/\r\n/g, '\n').trimEnd();

const noReview = { needsProposalRevision: false, reviewComplete: false, activeReviews: [] };
const statuses = (overrides) => resolveStepStatuses({
  status: 'DIAJUKAN', adminRevision: false, checksComplete: false, review: noReview, supervisorAssigned: false, ...overrides,
});

test('resolveStatusConfig memakai perbaikan administrasi, status dikenal, dan cadangan', () => {
  assert.equal(resolveStatusConfig('ACC', true).label, 'Perlu Perbaikan Administrasi');
  assert.equal(resolveStatusConfig('ACC', false).label, 'ACC Administrasi');
  assert.deepEqual(
    resolveStatusConfig('ARSIP', false),
    { label: 'ARSIP', badgeClass: 'bg-subtle text-secondary', desc: 'Status pengajuan sedang diproses.' },
  );
});

test('label reguler mengikuti pemeriksaan, review dan penetapan pembimbing', () => {
  const { COMPLETED, IN_PROGRESS, PENDING, WARNING } = STEP_STATUS;
  const label = (status, verification, review, decision = PENDING) =>
    resolveStatusConfig(status, false, false, [COMPLETED, verification, review, decision]).label;
  assert.equal(label('DIAJUKAN', IN_PROGRESS, PENDING), 'Menunggu Verifikasi Admin');
  assert.equal(label('DIAJUKAN', COMPLETED, PENDING), 'Menunggu Review Proposal');
  assert.equal(label('DIAJUKAN', COMPLETED, IN_PROGRESS), 'Sedang Direview');
  assert.equal(label('DIAJUKAN', COMPLETED, WARNING), 'Perlu Revisi Proposal');
  assert.equal(label('DIAJUKAN', COMPLETED, COMPLETED), 'Menunggu ACC Administrasi');
  assert.equal(label('ACC', IN_PROGRESS, PENDING), 'Menunggu Pemeriksaan Ulang');
  assert.equal(label('ACC', COMPLETED, COMPLETED), 'Menunggu Penetapan Pembimbing');
  assert.equal(label('ACC', COMPLETED, COMPLETED, COMPLETED), 'Pembimbing Sudah Ditetapkan');
  assert.equal(resolveStatusConfig('DIAJUKAN', true, false, [COMPLETED, WARNING, WARNING]).label, 'Perlu Perbaikan Administrasi');
  assert.equal(resolveStatusConfig('DIAJUKAN', false, true, [COMPLETED, COMPLETED, WARNING]).label, 'Menunggu Keputusan Kaprodi');
});

test('needsAdminRevision aktif bila salah satu pemeriksaan BELUM_OK', () => {
  assert.equal(needsAdminRevision({ status_pemeriksaan_berkas: 'BELUM_OK' }), true);
  assert.equal(needsAdminRevision({ status_pemeriksaan_akademik: 'BELUM_OK' }), true);
  assert.equal(needsAdminRevision({ status_pemeriksaan_berkas: 'OK_LENGKAP' }), false);
});

test('resolveStepStatuses mengikuti urutan pengajuan reguler', () => {
  const { COMPLETED, IN_PROGRESS, PENDING, WARNING, REJECTED, STOPPED } = STEP_STATUS;
  assert.deepEqual(statuses({ status: 'DRAFT' }), [PENDING, PENDING, PENDING, PENDING]);
  assert.deepEqual(statuses({}), [COMPLETED, IN_PROGRESS, PENDING, PENDING]);
  assert.deepEqual(statuses({ adminRevision: true }), [COMPLETED, WARNING, PENDING, PENDING]);
  assert.deepEqual(statuses({ status: 'TIDAK_ACC' }), [COMPLETED, REJECTED, STOPPED, STOPPED]);
  assert.deepEqual(statuses({ status: 'TIDAK_ACC', extension: true }), [COMPLETED, REJECTED, PENDING, REJECTED]);
  assert.deepEqual(
    statuses({ status: 'ACC', checksComplete: true, review: { ...noReview, reviewComplete: true, activeReviews: [{}] } }),
    [COMPLETED, COMPLETED, COMPLETED, IN_PROGRESS],
  );
  assert.equal(statuses({ review: { ...noReview, needsProposalRevision: true, activeReviews: [{}] } })[2], WARNING);
  assert.equal(statuses({ review: { ...noReview, activeReviews: [{}] } })[2], IN_PROGRESS);
  assert.equal(statuses({ supervisorAssigned: true })[3], COMPLETED);
});

test('tahap review ditandai tidak diperlukan untuk perpanjangan LANJUT tanpa mengubah tahap lain', () => {
  const skipped = statuses({ reviewRequired: false, review: { ...noReview, needsProposalRevision: true } });
  assert.equal(skipped[2], STEP_STATUS.SKIPPED);
  assert.equal(skipped[0], STEP_STATUS.COMPLETED);
});

test('summarizeReviews hanya menghitung penugasan aktif dan mencocokkan proposal terkini', () => {
  const reviews = {
    dokumen_pengajuan_id: 5,
    riwayat_revisi: [{ nomor_versi: 1 }],
    items: [
      { status_penugasan: 'AKTIF', hasil_versi_terkini: 'LAYAK', riwayat: [{ dokumen_pengajuan_id: 4, versi_topik_id: 1 }, { dokumen_pengajuan_id: 5, versi_topik_id: 1, id: 'cur' }] },
      { status_penugasan: 'NONAKTIF', hasil_versi_terkini: 'TIDAK_LAYAK', riwayat: [] },
    ],
  };
  const summary = summarizeReviews(reviews, 1);
  assert.equal(summary.activeReviews.length, 1);
  assert.equal(summary.reviewComplete, true);
  assert.equal(summary.needsProposalRevision, false);
  assert.equal(summary.currentReview(summary.activeReviews[0]).id, 'cur');
  assert.equal(summary.currentProposalId, 5);

  const empty = summarizeReviews(null, 1);
  assert.deepEqual([empty.activeReviews, empty.notes, empty.reviewComplete, empty.currentProposalId], [[], [], false, null]);
});

test('buildProgressSteps mengisi nama tahap pada langkah pertama', () => {
  const steps = buildProgressSteps(['A', 'B', 'C', 'D'], 'ISCP');
  assert.equal(steps[0].desc, 'Mahasiswa mengirimkan formulir dan berkas ISCP');
  assert.deepEqual(steps.map((step) => step.status), ['A', 'B', 'C', 'D']);
});

test('summarizeSchedule dan effectiveSchedule menangani jadwal kosong', () => {
  withFrozenNow('2026-12-12T00:00:00Z', () => {
    assert.equal(summarizeSchedule(null).remainingDays, null);
    assert.equal(summarizeSchedule({ tgl_selesai: '2026-12-10T00:00:00Z' }).remainingDays, 0);
    assert.equal(summarizeSchedule({ tanggal_selesai: '2026-12-14T00:00:00Z' }).remainingDays, 2);
  });
  assert.equal(effectiveSchedule(null, null), null);
  assert.equal(effectiveSchedule({ a: 1 }, { tahun_ajaran: 'x' }).a, 1);
  assert.deepEqual(effectiveSchedule(null, { tahun_ajaran: '2026/2027', semester: 'Ganjil' }), {
    tahun_ajaran: '2026/2027', semester: 'Ganjil', tgl_selesai: null, is_open: true,
  });
});

test('tampilan progres bersama identik dengan tracker KP asli pada semua kasus', () => {
  const { default: Fixture } = loadBundled('client/test/entries/kpProgressEntry.jsx');
  for (const [name, testCase] of Object.entries(KP_PROGRESS_CASES)) {
    const golden = readGolden(name);
    const html = withFrozenNow('2026-12-12T00:00:00Z', () => normalizeMarkup(renderToStaticMarkup(createElement(Fixture, testCase))));
    assert.equal(html, golden, `kasus ${name} berbeda dari tracker asli`);
  }
});

test('KpApplicationTracker memakai komponen bersama dan tetap identik dengan tampilan asli', () => {
  const { default: Tracker } = loadBundled('client/src/components/mahasiswa/pengajuan-kp/KpApplicationTracker.jsx');
  for (const [name, testCase] of Object.entries(KP_PROGRESS_CASES)) {
    const golden = readGolden(name);
    const html = withFrozenNow('2026-12-12T00:00:00Z', () => normalizeMarkup(renderToStaticMarkup(createElement(Tracker, testCase))));
    assert.equal(html, golden, `kasus ${name} berbeda dari tampilan asli`);
  }
  assert.equal(renderToStaticMarkup(createElement(Tracker, { pengajuan: null })), '');
});

test('tahap review yang dilewati tampil sebagai Tidak Diperlukan', () => {
  const { ProgressStepper } = loadBundled('client/test/entries/stepperEntry.jsx');
  const steps = buildProgressSteps(statuses({ reviewRequired: false }), 'KP');
  const html = renderToStaticMarkup(createElement(ProgressStepper, { steps, schedule: null }));
  assert.match(html, /Tidak Diperlukan/);
});
