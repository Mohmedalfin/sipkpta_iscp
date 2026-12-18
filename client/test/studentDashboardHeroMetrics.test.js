import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { MemoryRouter, DashboardHero, DashboardMetrics } = loadBundled('client/test/entries/studentDashboardEntry.jsx');

const query = (data) => ({ data, isError: false, isPending: false });
const base = (overrides = {}) => ({
  stage: 'ISCP', actionState: 'ready', actionRefreshFailed: false, application: null, guidance: null, guidanceId: null,
  rows: [{ stage: 'ISCP', to: '/mahasiswa/iscp', type: 'Lanjut', status: 'Diajukan' }],
  progress: query(null), guidanceProof: query(null),
  action: { kind: 'apply', title: 'Ajukan proposal ISCP', statusLabel: 'Siap diajukan', description: 'Lengkapi pengajuan.',
    label: 'Ajukan', to: '/mahasiswa/iscp/ajukan' },
  ...overrides,
});
const render = (Component, dashboard) => renderToStaticMarkup(
  createElement(MemoryRouter, null, createElement(Component, { dashboard })));

test('kartu metrik kosong memakai teks redup dan keterangan tahap', () => {
  const html = render(DashboardMetrics, base());
  assert.match(html, /Belum dimulai/);
  assert.match(html, /Belum ada bimbingan aktif/);
  assert.match(html, /Belum ada pengajuan aktif/);
  assert.match(html, /Tahap Capstone Project/);
  assert.match(html, /text-amber-700/);
  assert.doesNotMatch(html, /font-extrabold/);
});

test('kartu sesi menampilkan rasio dan progress bar saat bimbingan aktif', () => {
  const html = render(DashboardMetrics, base({
    guidance: { id: 1 }, guidanceId: 1,
    action: { kind: 'guidance', title: 'Bimbingan', statusLabel: 'Menunggu ACC Pembimbing', description: 'x', label: 'Buka', to: '/b' },
    progress: query({ jumlah: { tervalidasi: 6 }, minimal_bimbingan: 8 }),
  }));
  assert.match(html, /role="progressbar"/);
  assert.match(html, /6 \/ 8/);
  assert.match(html, /Lanjut · Bimbingan aktif/);
  assert.match(html, /text-brand-pressed/);
});

test('data belum tersedia saat aksi gagal dimuat tidak menampilkan angka palsu', () => {
  const html = render(DashboardMetrics, base({ actionRefreshFailed: true }));
  assert.match(html, /Data belum tersedia/);
  assert.doesNotMatch(html, /Belum dimulai/);
});

test('hero memakai langkah bernomor dan jumlah langkah tersisa', () => {
  const html = render(DashboardHero, base());
  assert.match(html, /1 langkah tersisa/);
  assert.match(html, /<ol/);
  assert.doesNotMatch(html, /font-extrabold/);
});
