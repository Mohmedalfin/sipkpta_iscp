import assert from 'node:assert/strict';
import test from 'node:test';
import { regularDraftAttempts } from '../src/services/shared/regular-draft-attempts.js';

test('satu penolakan membuka draf baru dan dua penolakan menghabiskan kesempatan', () => {
  const first = { id: 1, status_pengajuan: 'TIDAK_ACC' };
  const second = { id: 2, status_pengajuan: 'TIDAK_ACC' };
  assert.equal(regularDraftAttempts([first]).reason, null);
  assert.deepEqual(regularDraftAttempts([first, second]), {
    active: undefined, latestRejected: second, reason: 'BATAS_PENGAJUAN_ULANG',
  });
});

test('pengajuan aktif memblokir draf baru meski memiliki riwayat penolakan', () => {
  for (const status of ['DRAFT', 'DIAJUKAN', 'ACC']) {
    const active = { id: 2, status_pengajuan: status };
    const rejected = { id: 1, status_pengajuan: 'TIDAK_ACC' };
    assert.deepEqual(regularDraftAttempts([rejected, active]), {
      active, latestRejected: rejected, reason: 'PENGAJUAN_AKTIF_SUDAH_ADA',
    });
  }
});
