import assert from 'node:assert/strict';
import test from 'node:test';
import { adminQueueProgress, adminQueueTotal, priorityAdminQueue, readAdminQueuePeriod, selectAdminDashboardPeriod,
  toApplicationQueue, toIdentityQueue } from '../src/utils/adminDashboard.js';

test('dashboard mengutamakan periode berjalan dan dapat memilih periode lain', () => {
  const future = { id: 2, status_periode: 'AKTIF', is_mendatang: true };
  const current = { id: 1, status_periode: 'AKTIF', is_berjalan: true };
  assert.equal(selectAdminDashboardPeriod([future, current], ''), current);
  assert.equal(selectAdminDashboardPeriod([future, current], '2'), future);
  assert.equal(selectAdminDashboardPeriod([future], ''), null);
  assert.equal(readAdminQueuePeriod(new URLSearchParams('periode=7')), '7');
  assert.equal(readAdminQueuePeriod(new URLSearchParams('periode=2147483648')), '');
});

test('dashboard membedakan jumlah nol dari sumber yang belum tersedia', () => {
  const queues = [{ code: 'KP', perluDiperiksa: 0, siapPutusan: 2 }, { code: 'TA', perluDiperiksa: 0, siapPutusan: 0 }];
  assert.equal(adminQueueTotal(queues, 'perluDiperiksa'), 0);
  assert.equal(adminQueueTotal([...queues, { code: 'ISCP' }], 'perluDiperiksa'), null);
  assert.equal(priorityAdminQueue(queues)?.code, 'KP');
  assert.equal(priorityAdminQueue([queues[1]]), null);
});

test('dashboard menyeragamkan ringkasan Data Diri dan pengajuan termasuk perbaikan serta progres', () => {
  const identity = toIdentityQueue({
    summary: { belumLengkap: 4, belumDiverifikasi: 3, perluPerbaikan: 2, terverifikasi: 11 },
    pagination: { total_items: 20 },
  }, '/data-diri');
  assert.deepEqual({ ...identity, progress: undefined }, { code: 'Data Diri', to: '/data-diri', perluDiperiksa: 3,
    perluPerbaikan: 2, belumLengkap: 4, selesai: 11, total: 20, progress: undefined });
  assert.equal(identity.progress.unit, 'mahasiswa');
  const kp = toApplicationQueue('KP', {
    summary: { perluDiperiksa: 1, perluPerbaikan: 2, siapPutusan: 3, sudahAcc: 5 }, pagination: { total: 10 },
  }, '/kp');
  assert.deepEqual({ ...kp, progress: undefined }, { code: 'KP', to: '/kp', perluDiperiksa: 1, perluPerbaikan: 2,
    siapPutusan: 3, selesai: 5, total: 10, progress: undefined });
  assert.equal(kp.progress.doneLabel, 'sudah ACC');
  assert.equal(adminQueueProgress(kp), 0.5);
  assert.equal(priorityAdminQueue([identity, kp])?.code, 'KP');
});

test('progres membedakan data belum tersedia, nol pengajuan, dan nilai di luar batas', () => {
  const loading = toApplicationQueue('TA', undefined, '/ta');
  assert.equal(loading.selesai, undefined);
  assert.equal(adminQueueProgress(loading), null);
  assert.equal(adminQueueProgress(toIdentityQueue(undefined, '/data-diri')), null);
  assert.equal(adminQueueProgress({ selesai: 0, total: 0 }), null);
  assert.equal(adminQueueProgress({ selesai: 0, total: 4 }), 0);
  assert.equal(adminQueueProgress({ selesai: 6, total: 4 }), 1);
});
