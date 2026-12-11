import assert from 'node:assert/strict';
import test from 'node:test';
import axios from 'axios';
import api from '../src/services/api.js';
import { getSession, saveSession } from '../src/services/session.js';
import { login, selectActiveRole } from '../src/services/auth.js';
import { apiBlobErrorMessage, apiErrorMessage } from '../src/services/apiError.js';
import { fetchMahasiswaList, mahasiswaErrorMessage } from '../src/services/masterMahasiswa.js';
import { fetchDosenList } from '../src/services/masterDosen.js';
import { fetchAdminDataDiriList } from '../src/services/adminDataDiri.js';
import { listSettings } from '../src/services/academicSettings.js';
import { approveSelectedAdminKp } from '../src/services/adminPengajuanKp.js';
import { changeAccountRole, fetchAccount, fetchAccounts, fetchManageableRoles } from '../src/services/accountManagement.js';
import { fetchReviewerTasks, fetchReviewerTask, fetchReviewerPdf, reviewerError } from '../src/services/reviewerProposal.js';

test('login multi-role dan switch memakai token baru serta mempertahankan refresh token', async (t) => {
  const previous = globalThis.sessionStorage;
  const storage = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  t.after(() => { globalThis.sessionStorage = previous; });
  const user = { id: 7, login_id: 'dosen-uji', roles: ['KAPRODI', 'PEMBIMBING', 'REVIEWER'] };
  const credentials = { login_id: user.login_id, password: 'password-fixture' };
  const post = t.mock.method(api, 'post', async (path, body) => ({ data: { data: path === '/api/auth/login'
    ? { accessToken: 'login-token', refreshToken: 'refresh-fixture', user: { ...user, activeRole: null } }
    : { accessToken: `token-${body.role}`, user: { ...user, activeRole: body.role } },
  } }));

  assert.deepEqual(saveSession(await login(credentials)).user, { ...user, activeRole: null });
  for (const role of ['PEMBIMBING', 'REVIEWER', 'KAPRODI']) {
    saveSession(await selectActiveRole(role));
    assert.equal(getSession().user.activeRole, role);
    assert.deepEqual(getSession().user.roles, user.roles);
    assert.equal(getSession().accessToken, `token-${role}`);
    assert.equal(getSession().refreshToken, 'refresh-fixture');
  }
  assert.deepEqual(post.mock.calls.map(({ arguments: args }) => args), [
    ['/api/auth/login', credentials],
    ...['PEMBIMBING', 'REVIEWER', 'KAPRODI'].map((role) => ['/api/auth/active-role', { role }]),
  ]);
});

test('Manajemen Akun memakai kontrak daftar, detail dan mutasi role tanpa input alasan', async (t) => {
  const signal = new AbortController().signal;
  const data = { items: [], pagination: { page: 1, limit: 20, total: 0 } };
  const get = t.mock.method(api, 'get', async (_path, config) => {
    assert.equal(config.signal, signal);
    return { data: { success: true, data } };
  });
  const post = t.mock.method(api, 'post', async () => ({ data: { success: true, data: { user_id: 12 } } }));
  const params = { type: 'DOSEN', page: 1, limit: 20, status: 'AKTIF', search: 'Dosen' };
  assert.deepEqual(await fetchAccounts(params, signal), data);
  await fetchAccount(12, signal);
  await fetchManageableRoles(signal);
  assert.deepEqual(get.mock.calls.map(({ arguments: args }) => args), [
    ['/api/admin-prodi/accounts', { params, signal }],
    ['/api/admin-prodi/accounts/12', { signal }],
    ['/api/admin-prodi/manageable-roles', { signal }],
  ]);
  const input = { code: 'REVIEWER' };
  assert.deepEqual(await changeAccountRole(12, input), { user_id: 12 });
  await changeAccountRole(12, { ...input, revoke: true });
  await changeAccountRole(12, { code: 'PEMBIMBING', revoke: true });
  assert.deepEqual(post.mock.calls.map(({ arguments: args }) => args), [
    ['/api/admin-prodi/accounts/12/roles', { role_code: 'REVIEWER' }],
    ['/api/admin-prodi/accounts/12/roles/REVIEWER/revoke', {}],
    ['/api/admin-prodi/accounts/12/roles/PEMBIMBING/revoke', {}],
  ]);
});

test('ACC administratif terpilih mengirim ID dan snapshot dalam satu request', async (t) => {
  const rows = [{ id: 8, expected_snapshot: 'a'.repeat(64) }, { id: 9, expected_snapshot: 'b'.repeat(64) }];
  const post = t.mock.method(api, 'post', async (url, payload) => {
    assert.equal(url, '/api/admin-prodi/pengajuan/acc-terpilih');
    assert.deepEqual(payload, { konfirmasi: true, items: rows });
    return { data: { data: { total: 2 } } };
  });
  assert.deepEqual(await approveSelectedAdminKp(rows), { total: 2 });
  assert.equal(post.mock.callCount(), 1);
});

test('pengaturan akademik memakai hasil satu refresh untuk beberapa 401 yang tiba bergantian', async (t) => {
  const adapter = api.defaults.adapter;
  const storage = globalThis.sessionStorage;
  const values = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  t.after(() => { api.defaults.adapter = adapter; globalThis.sessionStorage = storage; });

  const user = { id: 1, login_id: 'test', roles: ['ADMIN_PRODI'], activeRole: 'ADMIN_PRODI' };
  saveSession({ accessToken: 'expired', refreshToken: 'refresh-old', user });
  const refresh = t.mock.method(axios, 'post', async (_url, payload) => {
    assert.deepEqual(payload, { refreshToken: 'refresh-old' });
    return { data: { data: { accessToken: 'renewed', refreshToken: 'refresh-new', user } } };
  });
  let releaseLateRequests;
  const waiting = new Promise((resolve) => { releaseLateRequests = resolve; });
  let lateRequests = 0;
  api.defaults.adapter = async (config) => {
    if (config.headers.Authorization === 'Bearer expired') {
      if (!config.url.endsWith('/periode-akademik')) {
        lateRequests++;
        await waiting;
      }
      throw Object.assign(new Error('Unauthorized'), { config, response: { status: 401 } });
    }
    assert.equal(config.headers.Authorization, 'Bearer renewed');
    return { config, status: 200, headers: {}, data: { data: [] } };
  };

  const results = Promise.all(['periods', 'requirements', 'documents'].map((resource) => listSettings(resource)));
  try {
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(lateRequests, 2);
    assert.equal(getSession()?.refreshToken, 'refresh-new');
  } finally {
    releaseLateRequests();
    assert.deepEqual(await results, [[], [], []]);
  }
  assert.equal(refresh.mock.callCount(), 1);
});

test('service daftar mempertahankan items, pagination, summary dan memisahkan signal dari query', async (t) => {
  const adapter = api.defaults.adapter;
  const storage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null, removeItem() {} };
  t.after(() => { api.defaults.adapter = adapter; globalThis.sessionStorage = storage; });
  const items = [{ id: 1 }];
  const pagination = { page: 2, limit: 15, total_items: 32, total_pages: 3 };
  const summary = { total: 32, aktif: 30 };
  const controller = new AbortController();
  let requests = 0;
  api.defaults.adapter = async (config) => {
    requests++;
    assert.equal(config.signal, controller.signal);
    assert.equal(config.params.signal, undefined);
    assert.equal(config.params.search, 'Budi');
    return { config, status: 200, headers: {}, data: { success: true, data: items, meta: { pagination, summary } } };
  };
  for (const fetchList of [fetchMahasiswaList, fetchDosenList, fetchAdminDataDiriList]) {
    assert.deepEqual(await fetchList({ page: 2, limit: 15, search: ' Budi ' }, { signal: controller.signal }),
      { items, pagination, summary });
  }
  controller.abort();
  await assert.rejects(fetchMahasiswaList({}, { signal: controller.signal }), { code: 'ERR_CANCELED' });
  assert.equal(requests, 3);
});

test('service reviewer dan konfigurasi meneruskan options serta menjaga respons JSON dan Blob', async (t) => {
  const adapter = api.defaults.adapter;
  const storage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null, removeItem() {} };
  t.after(() => { api.defaults.adapter = adapter; globalThis.sessionStorage = storage; });
  const controller = new AbortController();
  const payload = { items: [], pagination: { total: 0 }, jumlah_eligible_bulk: 0 };
  const blob = new Blob(['PDF'], { type: 'application/pdf' });
  api.defaults.adapter = async (config) => {
    assert.equal(config.signal, controller.signal);
    return { config, status: 200, headers: {}, data: config.responseType === 'blob' ? blob : { data: payload } };
  };
  const options = { signal: controller.signal };
  assert.deepEqual(await fetchReviewerTasks({}, options), payload);
  assert.deepEqual(await fetchReviewerTask(1, options), payload);
  assert.deepEqual(await listSettings('periods', {}, options), payload);
  assert.equal(await fetchReviewerPdf(1, options), blob);
});

test('error umum mempertahankan pesan backend dan timeout impor tanpa menampilkan pesan teknis Axios', async () => {
  const backend = { response: { data: { error: { message: 'Versi proposal berubah.' } } } };
  assert.equal(apiErrorMessage(backend), 'Versi proposal berubah.');
  assert.equal(mahasiswaErrorMessage({ code: 'ECONNABORTED' }),
    'Proses terlalu lama. Periksa kembali hasil impor sebelum mencoba ulang.');
  assert.equal(apiErrorMessage({ message: 'Network Error' }), 'Koneksi ke server gagal. Periksa jaringan Anda.');
  assert.equal(apiErrorMessage({}, { fallback: 'Gagal memuat.' }), 'Gagal memuat.');
  assert.equal(await reviewerError(new Error('Isi catatan.')), 'Isi catatan.');
  assert.equal(await reviewerError({ isAxiosError: true, message: 'Network Error' }),
    'Koneksi ke server gagal. Periksa jaringan Anda.');
  assert.equal(await apiBlobErrorMessage({ response: { data: new Blob([JSON.stringify(backend.response.data)]) } }),
    'Versi proposal berubah.');
  assert.equal(await apiBlobErrorMessage({ response: { data: new Blob(['<html>error</html>']) } }, { fallback: 'Gagal unduh.' }), 'Gagal unduh.');
});
