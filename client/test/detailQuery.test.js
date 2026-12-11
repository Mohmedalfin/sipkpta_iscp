import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import api from '../src/services/api.js';
import {
  DetailUnavailableError,
  PREFETCH_INTENT_DELAY_MS,
  detailErrorMessage,
  prefetchOnIntent,
  requireDetail,
} from '../src/utils/detailQuery.js';
import { LIVE_DETAIL_STALE_TIME_MS, detailCacheOptions, isRealtimeQuery } from '../src/services/realtimeQueries.js';
import { mahasiswaDetailQuery } from '../src/services/masterMahasiswa.js';
import { dosenDetailQuery } from '../src/services/masterDosen.js';
import { adminDataDiriDetailQuery } from '../src/services/adminDataDiri.js';
import { adminKpDetailQuery } from '../src/services/adminPengajuanKp.js';
import { createAdminApplicationApi } from '../src/services/adminApplicationApi.js';
import { kaprodiReviewerDetailQuery } from '../src/services/kaprodiReviewerKp.js';
import { kaprodiFinalisasiDetailQuery } from '../src/services/kaprodiFinalisasiKp.js';

function mockApi(t, respond) {
  const originalAdapter = api.defaults.adapter;
  const storage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null, removeItem() {} };
  t.after(() => { api.defaults.adapter = originalAdapter; globalThis.sessionStorage = storage; });
  const urls = [];
  api.defaults.adapter = async (config) => {
    urls.push(config.url);
    return { data: { success: true, data: respond(config) }, status: 200, statusText: 'OK', headers: {}, config };
  };
  return urls;
}

test('requireDetail accepts the requested record and rejects any other', () => {
  const data = { id: 7 };
  assert.equal(requireDetail(data, '7', 'hilang'), data);
  assert.throws(() => requireDetail({ id: 8 }, 7, 'hilang'), { name: 'DetailUnavailableError', message: 'hilang' });
  assert.throws(() => requireDetail(null, 7, 'hilang'), DetailUnavailableError);
  assert.equal(requireDetail({ mahasiswa: { id: 3 } }, 3, 'x', (value) => value.mahasiswa.id).mahasiswa.id, 3);
});

test('detail error message prefers the missing-record message over the domain one', () => {
  const domainMessage = () => 'Pesan domain';
  assert.equal(detailErrorMessage(null, domainMessage), '');
  assert.equal(detailErrorMessage(new DetailUnavailableError('Tidak tersedia'), domainMessage), 'Tidak tersedia');
  assert.equal(detailErrorMessage(new Error('jaringan'), domainMessage), 'Pesan domain');
});

test('only detail families refreshed by realtime events get the longer cache window', () => {
  const live = { staleTime: LIVE_DETAIL_STALE_TIME_MS };
  assert.deepEqual(detailCacheOptions(adminKpDetailQuery(3).queryKey), live);
  assert.deepEqual(detailCacheOptions(createAdminApplicationApi('ISCP').detailQuery(3).queryKey), live);
  assert.deepEqual(detailCacheOptions(createAdminApplicationApi('TA').detailQuery(3).queryKey), live);
  assert.deepEqual(detailCacheOptions(kaprodiReviewerDetailQuery(3, 'KP').queryKey), live);
  assert.deepEqual(detailCacheOptions(kaprodiFinalisasiDetailQuery(3, 'KP').queryKey), live);
  // No SSE events cover these, so they inherit the client default instead of a longer window.
  assert.deepEqual(detailCacheOptions(mahasiswaDetailQuery(3).queryKey), {});
  assert.deepEqual(detailCacheOptions(dosenDetailQuery(3).queryKey), {});
  assert.deepEqual(detailCacheOptions(adminDataDiriDetailQuery(3).queryKey), {});
});

test('prefetch waits for the pointer to rest and is cancelled by leaving', async () => {
  const calls = [];
  const intent = prefetchOnIntent(() => calls.push('prefetch'), 20);
  const button = {};
  intent.onPointerEnter({ currentTarget: button });
  intent.onPointerLeave({ currentTarget: button });
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.deepEqual(calls, []);

  intent.onFocus({ currentTarget: button });
  intent.onPointerEnter({ currentTarget: button });
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.deepEqual(calls, ['prefetch']);
  assert.ok(PREFETCH_INTENT_DELAY_MS > 0);
});

test('modal detail query keys stay in the families that realtime events refresh', () => {
  const iscp = createAdminApplicationApi('ISCP');
  const ta = createAdminApplicationApi('TA');
  assert.deepEqual(adminKpDetailQuery(3).queryKey, ['admin-kp-detail', 3]);
  assert.deepEqual(iscp.detailQuery(3).queryKey, ['iscp-admin-detail', 3]);
  assert.deepEqual(ta.detailQuery(3).queryKey, ['ta-admin-detail', 3]);
  assert.deepEqual(kaprodiReviewerDetailQuery(3, 'TA').queryKey, ['kaprodi-reviewer-detail', 3, 'TA']);
  assert.deepEqual(kaprodiFinalisasiDetailQuery(3, 'KP').queryKey, ['kaprodi-finalisasi-kp-detail', 'KP', 3]);

  const event = (tahap) => [{ type: 'pengajuan.administration.updated', tahap, resource_id: 3 }];
  assert.equal(isRealtimeQuery(adminKpDetailQuery(3).queryKey, event('KP')), true);
  assert.equal(isRealtimeQuery(iscp.detailQuery(3).queryKey, event('ISCP')), true);
  assert.equal(isRealtimeQuery(ta.detailQuery(3).queryKey, event('TA')), true);
  assert.equal(isRealtimeQuery(ta.detailQuery(4).queryKey, event('TA')), false);
  assert.equal(isRealtimeQuery(ta.detailQuery(3).queryKey, event('ISCP')), false);
  assert.equal(isRealtimeQuery(kaprodiReviewerDetailQuery(3, 'TA').queryKey, event('TA')), true);
  assert.equal(isRealtimeQuery(kaprodiFinalisasiDetailQuery(3, 'KP').queryKey, event('KP')), true);
  assert.equal(isRealtimeQuery(adminDataDiriDetailQuery(3).queryKey, event('KP')), false);
});

test('modal detail queries cache the record they asked for and reject a mismatched one', async (t) => {
  const urls = mockApi(t, (config) => {
    if (config.url.includes('verifikasi-data-diri')) return { mahasiswa: { id: 5 } };
    if (config.url.includes('penugasan-reviewer')) return { item: { id: 5 } };
    return { id: 5 };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const queries = [mahasiswaDetailQuery(5), dosenDetailQuery(5), adminDataDiriDetailQuery(5), adminKpDetailQuery(5),
    createAdminApplicationApi('TA').detailQuery(5), kaprodiReviewerDetailQuery(5, 'KP'), kaprodiFinalisasiDetailQuery(5, 'KP')];
  for (const options of queries) {
    const data = await client.fetchQuery(options);
    assert.ok(data, options.queryKey[0]);
    assert.equal(client.getQueryData(options.queryKey), data);
  }
  assert.equal(urls.length, queries.length);

  await assert.rejects(client.fetchQuery(adminKpDetailQuery(6)), {
    name: 'DetailUnavailableError', message: 'Detail pengajuan tidak tersedia. Coba lagi.',
  });
  await assert.rejects(client.fetchQuery(adminDataDiriDetailQuery(6)), DetailUnavailableError);
});
