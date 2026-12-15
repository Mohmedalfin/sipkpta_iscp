import test from 'node:test';
import assert from 'node:assert/strict';
import { submitExtensionController } from '../src/controllers/perpanjangan.controller.js';

// Pernyataan ditolak sebelum prisma disentuh, sehingga stub kosong cukup untuk jalur gagal.
async function submit(body, id = '5') {
  const handler = submitExtensionController({});
  const response = { statusCode: null, payload: null, status(code) { this.statusCode = code; return this; }, json(data) { this.payload = data; return this; } };
  await handler({ params: { id }, body, auth: { user: { id: 1 } } }, response, (error) => { throw error; });
  return response;
}

test('kirim perpanjangan menolak tanpa pernyataan atau dengan nilai selain true', async () => {
  for (const body of [undefined, {}, { declarationAccepted: false }, { declarationAccepted: 'true' }, { declarationAccepted: 1 }]) {
    const response = await submit(body);
    assert.equal(response.statusCode, 400, JSON.stringify(body));
    assert.equal(response.payload.error.code, 'DECLARATION_REQUIRED');
  }
});

test('kirim perpanjangan menolak field asing dan id tidak valid sebagai VALIDATION_ERROR', async () => {
  assert.equal((await submit({ declarationAccepted: true, status: 'ACC' })).payload.error.code, 'VALIDATION_ERROR');
  assert.equal((await submit([true])).payload.error.code, 'VALIDATION_ERROR');
  assert.equal((await submit({ declarationAccepted: true }, 'abc')).payload.error.code, 'VALIDATION_ERROR');
});
