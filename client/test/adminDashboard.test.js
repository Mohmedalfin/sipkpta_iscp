import assert from 'node:assert/strict';
import test from 'node:test';
import { adminQueueTotal, priorityAdminQueue, readAdminQueuePeriod, selectAdminDashboardPeriod } from '../src/utils/adminDashboard.js';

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
