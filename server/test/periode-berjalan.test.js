import assert from 'node:assert/strict';
import test from 'node:test';
import { getRunningPeriod } from '../src/services/konfigurasi-akademik.service.js';

const row = (id, mulai, selesai, status = 'AKTIF') => ({
  id, tahun_ajaran: '2026/2027', semester: 'GANJIL', status_periode: status,
  tanggal_mulai: new Date(mulai), tanggal_selesai: new Date(selesai), _count: { jadwal_proses: 0, pengajuan: 0 },
});
const dbWith = (rows) => ({ periodeAkademik: { findMany: async () => rows } });
const now = new Date('2026-12-18T05:00:00Z');

test('periode berjalan: aktif dan hari ini dalam rentang tanggal', async () => {
  const result = await getRunningPeriod(dbWith([row(2, '2027-03-01', '2027-08-31'), row(1, '2026-09-01', '2027-02-28')]), now);
  assert.deepEqual(result, { id: 1, tahun_ajaran: '2026/2027', semester: 'GANJIL',
    tanggal_mulai: '2026-09-01', tanggal_selesai: '2027-02-28' });
});

test('periode berjalan: null bila tidak ada periode aktif yang mencakup hari ini', async () => {
  assert.equal(await getRunningPeriod(dbWith([row(2, '2027-03-01', '2027-08-31')]), now), null);
  assert.equal(await getRunningPeriod(dbWith([]), now), null);
});
