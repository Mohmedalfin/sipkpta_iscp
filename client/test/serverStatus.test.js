import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AxiosError } from 'axios';
import { isServerDown, isServerDownError, onServerRecovered, setServerDown } from '../src/services/serverStatus.js';
import api, { checkServer } from '../src/services/api.js';

globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const failure = (config, status) => new AxiosError('uji', status ? 'ERR_BAD_RESPONSE' : 'ERR_NETWORK', config, {},
  status ? { status, config, data: {}, headers: {} } : undefined);

/** Mengganti jaringan dengan `handler(path)`: angka status, atau undefined untuk sambungan gagal. */
async function withNetwork(handler, run) {
  const original = api.defaults.adapter;
  const calls = [];
  api.defaults.adapter = async (config) => {
    calls.push(`${config.method} ${config.url}`);
    const status = handler(config.url);
    if (status === 200) return { status, config, data: {}, headers: {} };
    throw failure(config, status);
  };
  try {
    await run(calls);
  } finally {
    api.defaults.adapter = original;
    setServerDown(false);
  }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

test('hanya sambungan gagal dan galat 5xx yang dianggap server bermasalah', () => {
  assert.equal(isServerDownError(failure({})), true);
  assert.equal(isServerDownError(failure({}, 503)), true);
  assert.equal(isServerDownError(failure({}, 403)), false);
  assert.equal(isServerDownError(new AxiosError('batal', 'ERR_CANCELED')), false);
  assert.equal(isServerDownError(new Error('galat lain')), false);
});

test('status mati diumumkan sekali dan pemulihan memanggil muat ulang', () => {
  let recovered = 0;
  const stop = onServerRecovered(() => { recovered += 1; });
  setServerDown(true);
  setServerDown(true);
  setServerDown(false);
  stop();
  assert.equal(recovered, 1);
});

test('satu endpoint yang gagal tidak menutup halaman selama server masih menjawab', async () => {
  await withNetwork((url) => (url === '/api/auth/me' ? 200 : 500), async (calls) => {
    await assert.rejects(api.get('/api/mahasiswa/riwayat'));
    await settle();
    assert.deepEqual(calls, ['get /api/mahasiswa/riwayat', 'get /api/auth/me']);
    assert.equal(isServerDown(), false);
  });
});

test('server dinyatakan mati bila pemeriksaan ulang juga gagal, lalu pulih saat menjawab', async () => {
  let reachable = false;
  await withNetwork(() => (reachable ? 200 : undefined), async () => {
    await assert.rejects(api.get('/api/notifikasi'));
    await settle();
    assert.equal(isServerDown(), true);
    reachable = true;
    await checkServer();
    assert.equal(isServerDown(), false);
  });
});

test('gagal menyimpan tidak memicu layar server mati', async () => {
  await withNetwork(() => undefined, async (calls) => {
    await assert.rejects(api.post('/api/pengajuan', {}));
    await settle();
    assert.deepEqual(calls, ['post /api/pengajuan']);
    assert.equal(isServerDown(), false);
  });
});

test('animasi server mati ditanam di dalam modul, bukan diambil saat server sudah mati', () => {
  const source = readFileSync(new URL('../src/components/common/ServerDownState.jsx', import.meta.url), 'utf8');
  assert.match(source, /from '\.\.\/\.\.\/assets\/server-down\.mp4\?inline'/);
});
