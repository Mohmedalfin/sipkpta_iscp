import assert from 'node:assert/strict';
import test from 'node:test';
import { listAdminKpApplications } from '../src/services/admin-pengajuan-kp.service.js';
import { listAdminRegular } from '../src/services/shared/admin-pengajuan-query.service.js';

for (const [stage, list] of [
  ['KP', listAdminKpApplications],
  ['ISCP', (db, query) => listAdminRegular(db, query, 'ISCP')],
  ['TA', (db, query) => listAdminRegular(db, query, 'TA')],
]) {
  test(`Ringkasan dashboard ${stage} dibatasi periode dan Prodi tanpa bergantung pada ukuran halaman`, async () => {
    const db = {
      programStudi: { findMany: async () => [{ id: 3 }] },
      pengajuan: {
        findMany: async ({ take }) => { assert.equal(take, 1); return []; },
        count: async () => 6,
        groupBy: async ({ where }) => {
          assert.equal(where.periode_akademik_id, 7);
          assert.equal(where.mahasiswa.program_studi_id, 3);
          return [
            { status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'BELUM_DIPERIKSA',
              status_pemeriksaan_akademik: 'BELUM_DIPERIKSA', _count: { _all: 4 } },
            { status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'OK_LENGKAP',
              status_pemeriksaan_akademik: 'OK_LENGKAP', _count: { _all: 2 } },
          ];
        },
      },
    };
    const result = await list(db, { page: 1, limit: 1, periode: 7, ringkasan: 'periode' });
    assert.equal(result.summary.perluDiperiksa, 4);
    assert.equal(result.summary.siapPutusan, 2);
  });
}
