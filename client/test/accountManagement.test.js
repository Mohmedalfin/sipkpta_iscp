import assert from 'node:assert/strict';
import test from 'node:test';
import { accountRoleOptions } from '../src/components/admin-prodi/manajemen-akun/accountPresentation.js';

const manageable = new Set(['REVIEWER', 'PEMBIMBING', 'KAPRODI']);

test('dropdown menampilkan tiga role dan menonaktifkan role yang sudah dimiliki', () => {
  const options = accountRoleOptions(['KAPRODI', 'PEMBIMBING'], manageable, true);
  assert.deepEqual(options.map(({ value }) => value), ['REVIEWER', 'PEMBIMBING', 'KAPRODI']);
  assert.deepEqual(options.filter(({ disabled }) => !disabled).map(({ value }) => value), ['REVIEWER']);
  assert.ok(options.filter(({ disabled }) => disabled).every(({ subtitle }) => subtitle === 'Sudah digunakan'));
  assert.ok(accountRoleOptions([], manageable, false).every(({ disabled }) => disabled));
});
