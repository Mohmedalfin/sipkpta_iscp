import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../src/services/api.js';
import { adminTaApplicationApi } from '../src/services/adminPengajuanTa.js';
import { adminIscpApplicationApi } from '../src/services/adminPengajuanIscp.js';
import { ADMIN_TA_LIST_QUERY, ADMIN_ISCP_LIST_QUERY, isRealtimeQuery } from '../src/services/realtimeQueries.js';
import { buildDocumentReview, getReviewAvailability } from '../src/components/admin-prodi/verifikasi-pengajuan-bersama/applicationReview.js';

const base = '/api/admin-prodi/pengajuan-ta';

test('Admin TA uses the TA list, detail, private PDF, examination and decision endpoints', async (t) => {
  const originalAdapter = api.defaults.adapter;
  const originalStorage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null, removeItem() {} };
  const requests = [];
  const snapshot = 'a'.repeat(64);
  const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });

  t.after(() => {
    api.defaults.adapter = originalAdapter;
    globalThis.sessionStorage = originalStorage;
  });
  api.defaults.adapter = async (config) => {
    requests.push(config);
    const data = config.responseType === 'blob' ? pdf : { data: { id: 5, snapshot } };
    return { config, status: 200, headers: {}, data };
  };

  await adminTaApplicationApi.list({ page: 2, limit: 15, search: '  Alin  ', periode: '4', jalur: 'LANJUT', antrean: 'SIAP_ACC' });
  const detail = await adminTaApplicationApi.detail(5);
  assert.equal(await adminTaApplicationApi.downloadDocument(5, 8), pdf);
  const { payload } = buildDocumentReview([{ id: 8 }], { 8: { status: 'OK_LENGKAP' } }, { explicit: true });
  await adminTaApplicationApi.examine(5, 'BERKAS', { expected_snapshot: detail.snapshot, ...payload });
  await adminTaApplicationApi.examine(5, 'NILAI', { expected_snapshot: detail.snapshot, status: 'BELUM_OK', catatan: 'Periksa transkrip.' });
  await adminTaApplicationApi.decide(5, { expected_snapshot: detail.snapshot, status: 'ACC', catatan: null });
  await adminTaApplicationApi.decide(5, { expected_snapshot: detail.snapshot, status: 'TIDAK_ACC', catatan: 'Persyaratan belum terpenuhi.' });
  await adminIscpApplicationApi.detail(5);
  const batchItems = [{ id: 5, expected_snapshot: snapshot }];
  await adminIscpApplicationApi.approveSelected(batchItems);
  await adminTaApplicationApi.approveSelected(batchItems);

  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['get', base],
    ['get', base + '/5'],
    ['get', base + '/5/dokumen/8/file'],
    ['patch', base + '/5/pemeriksaan-berkas'],
    ['patch', base + '/5/pemeriksaan-nilai'],
    ['post', base + '/5/keputusan'],
    ['post', base + '/5/keputusan'],
    ['get', '/api/admin-prodi/pengajuan-iscp/5'],
    ['post', '/api/admin-prodi/pengajuan-iscp/acc-terpilih'],
    ['post', base + '/acc-terpilih'],
  ]);
  assert.deepEqual(requests[0].params, { page: 2, limit: 15, search: 'Alin', periode: 4, jalur: 'LANJUT', antrean: 'SIAP_ACC' });
  assert.equal(requests[2].responseType, 'blob');
  assert.deepEqual(JSON.parse(requests[3].data), {
    expected_snapshot: snapshot, status: 'OK_LENGKAP', catatan: null,
    dokumen: [{ id: 8, status: 'OK_LENGKAP' }],
  });
  for (const index of [4, 5, 6]) assert.equal(JSON.parse(requests[index].data).expected_snapshot, snapshot);
  assert.equal(JSON.parse(requests[6].data).catatan, 'Persyaratan belum terpenuhi.');
  for (const index of [8, 9]) {
    assert.deepEqual(JSON.parse(requests[index].data), { konfirmasi: true, items: batchItems });
  }
});

test('TA requires explicit file results and a note for each rejected file', () => {
  const docs = [{ id: 8 }, { id: 9 }];
  const options = { explicit: true };
  assert.ok(buildDocumentReview(docs, {}, options).error);
  const reviews = { 8: { status: 'OK_LENGKAP' }, 9: { status: 'BELUM_OK', catatan: '   ' } };
  assert.ok(buildDocumentReview(docs, reviews, options).error);
  reviews[9].catatan = '  Unggah berkas yang sah.  ';
  const { payload } = buildDocumentReview(docs, reviews, options);
  assert.equal(payload.status, 'BELUM_OK');
  assert.equal(payload.dokumen[1].catatan, 'Unggah berkas yang sah.');
});

test('TA decision follows category gates, verified identity and application lock', () => {
  const ready = {
    status_pengajuan: 'DIAJUKAN',
    status_pemeriksaan_berkas: 'OK_LENGKAP',
    status_pemeriksaan_akademik: 'OK_LENGKAP',
    mahasiswa: { verifikasi_data_diri: { status_verifikasi: 'TERVERIFIKASI' } },
    requirements: [{ id: 2 }],
    dokumen_pengajuan: [
      { id: 5, persyaratan_pengajuan_id: 2, status_pemeriksaan: 'OK_LENGKAP' },
      { id: 6, persyaratan_pengajuan_id: 3, status_pemeriksaan: 'BELUM_DIPERIKSA' },
    ],
  };

  assert.equal(getReviewAvailability(ready, 'TA').canAcc, true);
  assert.equal(getReviewAvailability({ ...ready, mahasiswa: {} }, 'TA').canAcc, false);
  assert.equal(getReviewAvailability({ ...ready, is_locked: true }, 'TA').isPending, false);
  assert.deepEqual(getReviewAvailability(ready, 'TA').docs.map(({ id }) => id), [5]);
  const revision = getReviewAvailability({ ...ready, status_pemeriksaan_akademik: 'BELUM_OK' }, 'TA');
  assert.equal(revision.canAcc, false);
  assert.equal(revision.canReviewGrades, false);
  const accepted = { ...ready, status_pengajuan: 'ACC', status_pemeriksaan_berkas: 'BELUM_DIPERIKSA' };
  assert.equal(getReviewAvailability(accepted, 'TA').canReviewFiles, true);
  assert.equal(getReviewAvailability({ ...accepted, is_locked: true }, 'TA').canReviewFiles, false);
});

test('TA administrative events invalidate only the TA list', () => {
  const change = [{ tahap: 'TA', type: 'pengajuan.administration.updated', resource_id: 5 }];
  assert.equal(isRealtimeQuery([ADMIN_TA_LIST_QUERY], change), true);
  assert.equal(isRealtimeQuery([ADMIN_ISCP_LIST_QUERY], change), false);
  assert.equal(isRealtimeQuery([ADMIN_TA_LIST_QUERY], [{ ...change[0], tahap: 'ISCP' }]), false);
});

