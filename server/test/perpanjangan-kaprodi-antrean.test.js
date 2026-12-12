import test from 'node:test';
import assert from 'node:assert/strict';
import {
  approveExtensionsBulkController, listKaprodiExtensionsController,
} from '../src/controllers/perpanjangan.controller.js';

// Validasi input ditolak sebelum prisma disentuh, sehingga stub kosong cukup.
async function call(controller, request) {
  const response = { statusCode: 200, payload: null, status(code) { this.statusCode = code; return this; }, json(data) { this.payload = data; return this; } };
  await controller({})({ auth: { user: { id: 1 } }, params: {}, query: {}, body: {}, ...request }, response, (error) => { throw error; });
  return response;
}

test('antrean Kaprodi menolak filter asing atau tidak valid', async () => {
  const invalid = [
    { stage: 'SEMINAR' }, { status: 'DRAFT' }, { jalur: 'LAIN' }, { berkas: 'SELESAI' }, { siap_acc: 'false' },
    { sort: 'acak' }, { q: 'x'.repeat(101) }, { limit: '101' }, { page: '0' }, { periode: 'abc' }, { admin: '1' },
  ];
  for (const query of invalid) {
    const response = await call(listKaprodiExtensionsController, { query });
    assert.equal(response.statusCode, 400, JSON.stringify(query));
    assert.equal(response.payload.error.code, 'VALIDATION_ERROR');
  }
});

test('ACC massal hanya menerima daftar id valid maksimal 100 tanpa field lain', async () => {
  const tooMany = Array.from({ length: 101 }, (_, index) => index + 1);
  const invalid = [undefined, {}, { ids: [] }, { ids: 'a' }, { ids: [0] }, { ids: ['1'] }, { ids: [1.5] },
    { ids: tooMany }, { ids: [1], decision: 'ACC' }, [1, 2]];
  for (const body of invalid) {
    const response = await call(approveExtensionsBulkController, { body });
    assert.equal(response.statusCode, 400, JSON.stringify(body)?.slice(0, 60));
    assert.equal(response.payload.error.code, 'VALIDATION_ERROR');
  }
});
