import assert from 'node:assert/strict';
import test from 'node:test';
import { listRequirementsController } from '../src/controllers/konfigurasi-akademik.controller.js';
import { getStage, listStages } from '../src/services/konfigurasi-akademik.service.js';

test('TA stage metadata uses the server policy and leaves KP and ISCP payloads compatible', async (t) => {
  const env = process.env.SIPKITA_TA_PROPOSAL_CODE;
  const iscpEnv = process.env.SIPKITA_ISCP_PROPOSAL_CODE;
  t.after(() => {
    if (env === undefined) delete process.env.SIPKITA_TA_PROPOSAL_CODE;
    else process.env.SIPKITA_TA_PROPOSAL_CODE = env;
    if (iscpEnv === undefined) delete process.env.SIPKITA_ISCP_PROPOSAL_CODE;
    else process.env.SIPKITA_ISCP_PROPOSAL_CODE = iscpEnv;
  });
  const rows = ['KP', 'ISCP', 'TA'].map((kode_tahap, i) => ({ id: i + 1, kode_tahap, is_aktif: true }));
  const db = {
    programStudi: { findMany: async () => [{ id: 1 }] },
    tahapAkademik: { findMany: async () => rows, findUnique: async () => rows[2] },
  };
  process.env.SIPKITA_ISCP_PROPOSAL_CODE = 'ISCP_NASKAH';
  process.env.SIPKITA_TA_PROPOSAL_CODE = 'TA_NASKAH';
  assert.deepEqual(await listStages(db), [rows[0], rows[1], { ...rows[2], kode_proposal: 'TA_NASKAH' }]);
  assert.equal((await getStage(db, 3)).kode_proposal, 'TA_NASKAH');
  process.env.SIPKITA_TA_PROPOSAL_CODE = 'ISCP_NASKAH';
  assert.equal((await getStage(db, 3)).kode_proposal, null);
});

test('requirement filter is applied to both results and pagination count', async () => {
  const scoped = [];
  const db = {
    programStudi: { findMany: async () => [{ id: 1 }] },
    persyaratanPengajuan: {
      findMany: async ({ where }) => { scoped.push(where); return []; },
      count: async ({ where }) => { scoped.push(where); return 0; },
    },
    $transaction: (promises) => Promise.all(promises),
  };
  const response = {
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await listRequirementsController(db)(
    { query: { tahap: '3', pilihan_topik: 'LANJUT', is_wajib: 'false' } }, response, (error) => { throw error; },
  );
  assert.equal(response.code, 200);
  assert.equal(response.body.data.pagination.total_items, 0);
  assert.equal(scoped.length, 2);
  assert.ok(scoped.every((where) => where.tahap_akademik_id === 3 && where.pilihan_topik === 'LANJUT' && where.is_wajib === false));
});

