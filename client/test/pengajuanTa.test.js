import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../src/services/api.js';
import { taApplicationApi } from '../src/services/pengajuanTa.js';
import { iscpApplicationApi } from '../src/services/pengajuanIscp.js';
import { isRealtimeQuery } from '../src/services/realtimeQueries.js';
import { buildIscpDraftPayload, hasCurrentProposalRejection, selectApplicationPath } from '../src/utils/iscpForm.js';

test('TA uses its own endpoints for the complete student application flow', async (t) => {
  const originalAdapter = api.defaults.adapter;
  const originalStorage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null, removeItem() {} };
  t.after(() => {
    api.defaults.adapter = originalAdapter;
    globalThis.sessionStorage = originalStorage;
  });

  const requests = [];
  const base = '/api/mahasiswa/pengajuan-ta';
  const eligibility = {
    basic_prerequisite_met: true,
    eligible_iscp_pengajuan_id: 8,
    periode_ta: [{ periode: { id: 3 }, can_create_jalur: { BARU: true, LANJUT: false } }],
  };
  api.defaults.adapter = async (config) => {
    const data = config.url.endsWith('/kelayakan-ta') ? eligibility
      : config.method === 'get' && config.url === base ? { items: [{ id: 13 }] } : { id: 13 };
    requests.push(config);
    return { config, status: 200, headers: {}, data: { data } };
  };

  const eligibilityData = await taApplicationApi.getEligibility();
  const [period] = eligibilityData.periode_ta;
  const path = selectApplicationPath(eligibilityData, period, true);
  const payload = buildIscpDraftPayload({ judul_penelitian: 'Judul TA', tema_penelitian_id: '4' }, {
    pilihanTopik: path,
    periodeAkademikId: period.periode.id,
    pengajuanPrasyaratId: eligibilityData.eligible_iscp_pengajuan_id,
  });
  const { id } = await taApplicationApi.createDraft(payload);
  assert.deepEqual(await taApplicationApi.list(), [{ id }]);
  await taApplicationApi.getDetail(id);
  await taApplicationApi.updateDraft(id, { lokasi_penelitian: 'Semarang' });
  const file = new Blob(['pdf'], { type: 'application/pdf' });
  await taApplicationApi.uploadDocument(id, 'TA_PROPOSAL', file);
  await taApplicationApi.downloadDocument(id, 23);
  await taApplicationApi.submit(id);
  await taApplicationApi.getHistory(id);
  await taApplicationApi.reviseProposal(id, {
    expected_dokumen_pengajuan_id: 23,
    expected_versi_topik_id: 4,
    file,
  });
  await iscpApplicationApi.getDetail(id);

  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['get', '/api/mahasiswa/kelayakan-ta'],
    ['post', base], ['get', base], ['get', base + '/13'], ['patch', base + '/13'],
    ['post', base + '/13/dokumen'], ['get', base + '/13/dokumen/23/file'],
    ['post', base + '/13/kirim'], ['get', base + '/13/riwayat'], ['post', base + '/13/revisi'],
    ['get', '/api/mahasiswa/pengajuan-iscp/13'],
  ]);
  assert.equal(JSON.parse(requests[1].data).pengajuan_prasyarat_id, 8);
  assert.equal(requests[5].data.get('kode_jenis'), 'TA_PROPOSAL');
  assert.equal(requests[6].responseType, 'blob');
  assert.deepEqual(JSON.parse(requests[7].data), { setuju_pernyataan: true });
  assert.equal(requests[9].data.get('expected_dokumen_pengajuan_id'), '23');
});

test('TA only defaults to LANJUT when the server offers it and prefill exists', () => {
  const eligibility = { prefill_lanjut: { tema_penelitian_id: 4 } };
  assert.equal(selectApplicationPath(eligibility, { can_create_jalur: { LANJUT: false, BARU: true } }, true), 'BARU');
  assert.equal(selectApplicationPath(eligibility, { can_create_jalur: { LANJUT: true, BARU: false } }, true), 'LANJUT');
  assert.equal(selectApplicationPath({}, { can_create_jalur: { LANJUT: true } }, true), 'BARU');
});

test('TA proposal revision requires active reviewer feedback for the current version', () => {
  const application = {
    status_pengajuan: 'DIAJUKAN',
    finalisasi: { proposal_terkini: { id: 23, versi_topik_id: 4 } },
  };
  const review = { hasil_review: 'TIDAK_LAYAK', dokumen_pengajuan_id: 23, versi_topik_id: 4 };
  const history = (status, attempt) => ({
    penugasan_dosen: [{
      jenis_penugasan: 'REVIEWER',
      status_penugasan: status,
      review_proposal: { riwayat_review: [attempt] },
    }],
  });
  assert.equal(hasCurrentProposalRejection(application, history('AKTIF', review)), true);
  assert.equal(hasCurrentProposalRejection(application, history('NONAKTIF', review)), false);
  assert.equal(hasCurrentProposalRejection(application, history('AKTIF', { ...review, versi_topik_id: 3 })), false);
  assert.equal(hasCurrentProposalRejection({ ...application, status_pengajuan: 'ACC' }, history('AKTIF', review)), false);
  const change = { type: 'pengajuan.review.updated', tahap: 'TA', resource_id: 13 };
  assert.equal(isRealtimeQuery(['ta-history', 13], [change]), true);
  assert.equal(isRealtimeQuery(['ta-history', 14], [change]), false);
  assert.equal(isRealtimeQuery(['iscp-history', 13], [change]), false);
});

