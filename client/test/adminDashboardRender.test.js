import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { buildSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { adminConfigurationChecks, toApplicationQueue, toIdentityQueue } from '../src/utils/adminDashboard.js';

const require = createRequire(import.meta.url);
const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: `
      export * from './AdminDashboardPanels.jsx';
    `,
    resolveDir: 'client/src/components/admin-prodi/dashboard',
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  packages: 'external',
  jsx: 'automatic',
  define: { 'import.meta.env': '{}' },
  write: false,
});
const module = { exports: {} };
new Function('module', 'exports', 'require', bundle.text)(module, module.exports, require);
const { AdminConfigurationPanel, AdminDashboardQueues, AdminDashboardShortcuts, AdminDashboardSummary, AdminDirectoryPanel,
  AdminScheduleStrip } = module.exports;

const queues = [
  toIdentityQueue({ summary: { belumDiverifikasi: 3, perluPerbaikan: 2, belumLengkap: 4, terverifikasi: 11 },
    pagination: { total_items: 20 } }, '/dd'),
  toApplicationQueue('KP', { summary: { perluDiperiksa: 1, perluPerbaikan: 2, siapPutusan: 3, sudahAcc: 5 },
    pagination: { total: 10 } }, '/kp'),
  toApplicationQueue('ISCP', { summary: { perluDiperiksa: 0, perluPerbaikan: 0, siapPutusan: 0, sudahAcc: 0 },
    pagination: { total: 0 } }, '/iscp'),
  toApplicationQueue('TA', undefined, '/ta'),
];
const render = (element) => renderToStaticMarkup(createElement(MemoryRouter, null, element));

test('antrean menampilkan bar komposisi, keterangan, dan tautan per antrean', () => {
  const html = render(createElement(AdminDashboardQueues, { allQueues: queues }));
  assert.equal((html.match(/<h3/g) ?? []).length, 4);
  assert.match(html, /aria-label="Komposisi antrean KP: Perlu diperiksa 1, Perlu perbaikan 2, Selesai 5"/);
  assert.match(html, /3 diperiksa · 2 perbaikan/);
  assert.match(html, /1 diperiksa · 2 perbaikan · 3 siap diputuskan/);
  assert.match(html, /11 dari 20 mahasiswa terverifikasi/);
  assert.match(html, /5 dari 10 pengajuan sudah ACC/);
  assert.match(html, /aria-label="Buka antrean KP"/);
  assert.match(html, /Prioritas/);
});

test('antrean membedakan nol pengajuan dan data belum tersedia', () => {
  const html = render(createElement(AdminDashboardQueues, { allQueues: queues }));
  assert.match(html, /Belum ada pengajuan pada periode ini/);
  assert.match(html, /Data belum tersedia/);
});

test('ringkasan menampilkan empat kartu dengan akun aktif dari data induk', () => {
  const html = render(createElement(AdminDashboardSummary, { allQueues: queues,
    students: { total: 400, aktif: 398, nonaktif: 2 }, lecturers: { total: 35, aktif: 33, nonaktif: 2, homebase: 20 } }));
  assert.equal((html.match(/<article/g) ?? []).length, 4);
  assert.match(html, /Perlu diperiksa/);
  assert.match(html, /Akun aktif/);
  assert.match(html, /398 mahasiswa · 33 dosen/);
  assert.doesNotMatch(html, /Fokus hari ini/);
});

test('data induk, jadwal, konfigurasi, dan akses cepat tampil sesuai datanya', () => {
  const directory = render(createElement(AdminDirectoryPanel,
    { students: { total: 10, aktif: 8, nonaktif: 2 }, lecturers: undefined }));
  assert.match(directory, /8 aktif/);
  assert.match(directory, /Data belum tersedia/);
  const strip = render(createElement(AdminScheduleStrip, { ready: true, views: [
    { code: 'KP', schedule: { state: 'OPEN', label: 'Sisa 3 hari', urgent: true, tanggalBuka: '2026-12-01T00:00:00Z', tanggalTutup: '2026-12-23T00:00:00Z' } },
    { code: 'ISCP', schedule: { state: 'NONE', label: 'Belum dijadwalkan', urgent: false } },
    { code: 'TA', schedule: undefined }] }));
  assert.match(strip, /Dibuka/);
  assert.match(strip, /text-amber-700/);
  assert.match(strip, /Belum dijadwalkan/);
  const config = render(createElement(AdminConfigurationPanel, { checks: adminConfigurationChecks({
    periodLabel: 'Ganjil 2026/2027', curricula: [{ is_aktif: false }], stages: undefined, scheduledStages: ['KP', 'ISCP', 'TA'], requirementCount: 3 }) }));
  assert.match(config, /1 perlu dilengkapi/);
  assert.match(config, /Belum ada kurikulum aktif/);
  assert.equal((render(createElement(AdminDashboardShortcuts)).match(/<li/g) ?? []).length, 4);
});
