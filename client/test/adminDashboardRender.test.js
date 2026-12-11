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
      export { default as AdminDashboardProgress } from './AdminDashboardProgress.jsx';
      export { AdminDashboardQueues } from './AdminDashboardPanels.jsx';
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
const { AdminDashboardProgress, AdminDashboardQueues } = module.exports;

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

test('tabel antrean menampilkan kolom Menunggu Perbaikan untuk Data Diri dan pengajuan', () => {
  const html = render(createElement(AdminDashboardQueues, { allQueues: queues }));
  assert.match(html, /Menunggu Perbaikan/);
  assert.equal((html.match(/<tr>/g) ?? []).length, 5);
  assert.match(html, /Data Diri<\/th><td[^>]*>3<\/td><td[^>]*>2<\/td><td[^>]*>—<\/td>/);
  assert.match(html, /KP<\/th><td[^>]*>1<\/td><td[^>]*>2<\/td><td[^>]*>3<\/td>/);
});

test('panel progres membedakan progres, nol pengajuan, dan data belum tersedia', () => {
  const html = render(createElement(AdminDashboardProgress, { queues }));
  assert.match(html, /11 dari 20 mahasiswa terverifikasi/);
  assert.match(html, /4 mahasiswa belum melengkapi dokumen/);
  assert.match(html, /5 dari 10 pengajuan sudah ACC/);
  assert.match(html, /aria-valuenow="5"/);
  assert.match(html, /50%/);
  assert.match(html, /Belum ada pengajuan pada periode ini/);
  assert.match(html, /Data belum tersedia/);
  assert.equal((html.match(/role="progressbar"/g) ?? []).length, 2);
});
