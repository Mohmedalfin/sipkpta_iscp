import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { buildSync } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { toApplicationQueue, toIdentityQueue } from '../src/utils/adminDashboard.js';

const require = createRequire(import.meta.url);
const { outputFiles: [bundle] } = buildSync({
  stdin: {
    contents: `
      export { AdminDashboardQueues, AdminDashboardSummary } from './AdminDashboardPanels.jsx';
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
const { AdminDashboardQueues, AdminDashboardSummary } = module.exports;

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

test('baris antrean menampilkan jumlah, tanda kosong, dan tautan per antrean', () => {
  const html = render(createElement(AdminDashboardQueues, { allQueues: queues }));
  assert.match(html, /Menunggu perbaikan/);
  assert.equal((html.match(/<li /g) ?? []).length, 4);
  assert.match(html, /Data Diri<[\s\S]*?<dd[^>]*>3<\/dd>[\s\S]*?<dd[^>]*>2<\/dd>[\s\S]*?<dd[^>]*>—<\/dd>/);
  assert.match(html, /KP<[\s\S]*?<dd[^>]*>1<\/dd>[\s\S]*?<dd[^>]*>2<\/dd>[\s\S]*?<dd[^>]*>3<\/dd>/);
  assert.match(html, /aria-label="Buka antrean KP"/);
  assert.match(html, /Prioritas/);
});

test('antrean membedakan progres, nol pengajuan, dan data belum tersedia', () => {
  const html = render(createElement(AdminDashboardQueues, { allQueues: queues }));
  assert.match(html, /11 dari 20 mahasiswa terverifikasi/);
  assert.match(html, /5 dari 10 pengajuan sudah ACC/);
  assert.match(html, /aria-valuenow="5"/);
  assert.match(html, /50%/);
  assert.match(html, /Belum ada pengajuan pada periode ini/);
  assert.match(html, /Data belum tersedia/);
  assert.equal((html.match(/role="progressbar"/g) ?? []).length, 2);
});

test('ringkasan menampilkan empat kartu terpisah termasuk fokus hari ini', () => {
  const html = render(createElement(AdminDashboardSummary,
    { period: null, personalQueue: queues[0], allQueues: queues, queues: queues.slice(1) }));
  assert.equal((html.match(/<article/g) ?? []).length, 4);
  assert.match(html, /Data diri perlu verifikasi/);
  assert.match(html, /Pengajuan siap diputuskan/);
  assert.match(html, /Fokus hari ini/);
  assert.match(html, /KP memiliki 4 pekerjaan yang bisa ditangani/);
  assert.match(html, /Buka antrean KP/);
});
