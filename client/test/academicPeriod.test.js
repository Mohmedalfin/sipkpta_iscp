import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { periodTitle, runningPeriodProgress } from '../src/utils/academicPeriod.js';

const period = { id: 1, tahun_ajaran: '2026/2027', semester: 'GANJIL', tanggal_mulai: '2026-09-01', tanggal_selesai: '2027-02-28' };

test('judul periode memakai huruf kapital di awal semester', () => {
  assert.equal(periodTitle(period), '2026/2027 Ganjil');
});

test('kemajuan periode: persen berlalu dan sisa hari menurut WIB', () => {
  const mid = runningPeriodProgress(period, new Date('2026-12-18T05:00:00Z'));
  assert.equal(mid.daysLeft, 72);
  assert.equal(mid.percent, 60);
  assert.equal(runningPeriodProgress(period, new Date('2026-08-01T00:00:00Z')).percent, 0);
  assert.deepEqual(runningPeriodProgress(period, new Date('2027-03-10T00:00:00Z')), { percent: 100, daysLeft: 0 });
});
