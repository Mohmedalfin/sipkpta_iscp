import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFinalisasiQueryParams,
  fetchKaprodiFinalisasiKpList,
  fetchKaprodiFinalisasiKpDetail,
  assignSupervisor,
  replaceSupervisor,
  retryIscpInheritance,
  supervisorQuotaQueryOptions,
  kaprodiFinalisasiKpErrorMessage,
} from '../src/services/kaprodiFinalisasiKp.js';
import api from '../src/services/api.js';

test('buildFinalisasiQueryParams supports cross-stage parameters (tahap, status_finalisasi, status)', () => {
  const result = buildFinalisasiQueryParams({
    page: 1,
    limit: 20,
    tahap: 'ISCP',
    status_finalisasi: 'SIAP_DIWARISKAN',
    q: 'budi',
  });

  assert.equal(result.tahap, 'ISCP');
  assert.equal(result.status_finalisasi, 'SIAP_DIWARISKAN');
  assert.equal(result.q, 'budi');
  assert.equal(result.limit, 20);
});

test('fetchKaprodiFinalisasiKpList targets /api/kaprodi/manajemen-pembimbing when tahap is provided', async () => {
  const originalGet = api.get;
  let interceptedUrl = null;
  let interceptedParams = null;

  api.get = async (url, options) => {
    interceptedUrl = url;
    interceptedParams = options?.params;
    return { data: { data: { items: [], pagination: { total: 0 } } } };
  };

  try {
    // 1. ISCP request
    await fetchKaprodiFinalisasiKpList({ tahap: 'ISCP', status_finalisasi: 'PERLU_PENETAPAN_MANUAL' });
    assert.equal(interceptedUrl, '/api/kaprodi/manajemen-pembimbing');
    assert.equal(interceptedParams.tahap, 'ISCP');
    assert.equal(interceptedParams.status_finalisasi, 'PERLU_PENETAPAN_MANUAL');

    // 2. Legacy KP request
    await fetchKaprodiFinalisasiKpList({ status_finalisasi: 'SIAP_DITETAPKAN' });
    assert.equal(interceptedUrl, '/api/kaprodi/pengajuan-kp/finalisasi');
    assert.equal(interceptedParams.status_finalisasi, 'SIAP_DITETAPKAN');
    assert.equal(interceptedParams.tahap, undefined);
  } finally {
    api.get = originalGet;
  }
});

test('fetchKaprodiFinalisasiKpDetail, assign, replace, and retry support stage: ISCP', async () => {
  const originalGet = api.get;
  const originalPost = api.post;

  let lastUrl = null;
  let lastBody = null;
  let lastOptions = null;

  api.get = async (url, options) => {
    lastUrl = url;
    lastOptions = options;
    return { data: { data: { item: { id: 88, status_finalisasi: 'SIAP_DIWARISKAN' } } } };
  };

  api.post = async (url, body, options) => {
    lastUrl = url;
    lastBody = body;
    lastOptions = options;
    return { data: { data: { success: true } } };
  };

  try {
    // Detail
    const detail = await fetchKaprodiFinalisasiKpDetail(88, { stage: 'ISCP' });
    assert.equal(lastUrl, '/api/kaprodi/manajemen-pembimbing/88');
    assert.equal(lastOptions?.params?.tahap, 'ISCP');
    assert.equal(detail.id, 88);

    // Assign manual
    await assignSupervisor(88, { dosen_id: 10, expected_dokumen_pengajuan_id: 2, expected_versi_topik_id: 3 }, { stage: 'ISCP' });
    assert.equal(lastUrl, '/api/kaprodi/manajemen-pembimbing/88/tetapkan');
    assert.equal(lastOptions?.params?.tahap, 'ISCP');
    assert.equal(lastBody.dosen_id, 10);
    assert.equal(lastBody.expected_versi_topik_id, 3);

    // Replace
    await replaceSupervisor(88, { dosen_baru_id: 15, alasan_penggantian: 'Dosen studi lanjut', expected_penugasan_id: 99 }, { stage: 'ISCP' });
    assert.equal(lastUrl, '/api/kaprodi/manajemen-pembimbing/88/ganti');
    assert.equal(lastOptions?.params?.tahap, 'ISCP');
    assert.equal(lastBody.dosen_id_baru, 15);
    assert.equal(lastBody.expected_penugasan_id, 99);

    // Retry inheritance
    await retryIscpInheritance(88);
    assert.equal(lastUrl, '/api/kaprodi/manajemen-pembimbing/88/wariskan-ulang');
    assert.equal(lastOptions?.params?.tahap, 'ISCP');
  } finally {
    api.get = originalGet;
    api.post = originalPost;
  }
});

test('kaprodiFinalisasiKpErrorMessage correctly handles 409 Conflict, locks, and validation codes', () => {
  const errAlreadyAssigned = { response: { data: { error: { code: 'SUPERVISOR_ALREADY_ASSIGNED' } } } };
  assert.equal(
    kaprodiFinalisasiKpErrorMessage(errAlreadyAssigned),
    'Dosen Pembimbing aktif sudah ditetapkan pada pengajuan ini. Gunakan fitur penggantian pembimbing jika diperlukan.'
  );

  const errSupervisionStarted = { response: { data: { error: { code: 'SUPERVISION_STARTED' } } } };
  assert.equal(
    kaprodiFinalisasiKpErrorMessage(errSupervisionStarted),
    'Bimbingan sudah dimulai. Dosen pembimbing tidak dapat diganti lagi melalui menu ini.'
  );

  const errNotReady = { response: { data: { error: { code: 'APPLICATION_NOT_READY' } } } };
  assert.equal(
    kaprodiFinalisasiKpErrorMessage(errNotReady),
    'Pengajuan belum memenuhi seluruh syarat kelayakan (berkas, nilai akademik, data diri, atau review proposal belum LAYAK).'
  );

  const errSameSupervisor = { response: { data: { error: { code: 'SAME_SUPERVISOR' } } } };
  assert.equal(
    kaprodiFinalisasiKpErrorMessage(errSameSupervisor),
    'Dosen pembimbing baru harus berbeda dari dosen pembimbing saat ini.'
  );

  const errStaleProposal = { response: { data: { error: { code: 'STALE_PROPOSAL' } } } };
  assert.equal(
    kaprodiFinalisasiKpErrorMessage(errStaleProposal),
    'Versi proposal pengajuan telah diperbarui. Silakan muat ulang halaman untuk data terbaru.'
  );
});

test('Kuota TA does not automatically retry when the academic stage is unavailable', () => {
  const blocked = { response: { status: 409, data: { error: { code: 'STAGE_UNAVAILABLE' } } } };
  const transient = { response: { status: 503 } };
  const options = supervisorQuotaQueryOptions('TA');
  assert.equal(options.retry(0, blocked), false);
  assert.equal(options.retry(0, transient), true);
  assert.equal(options.retry(1, transient), false);
  assert.equal(options.retryOnMount, false);
  assert.equal(options.refetchOnWindowFocus({ state: { error: blocked } }), false);
  assert.equal(options.refetchOnReconnect({ state: { error: blocked } }), false);
  assert.match(kaprodiFinalisasiKpErrorMessage(blocked), /tahap akademik yang aktif/);
  for (const scope of ['KP', 'ISCP', 'GABUNGAN']) assert.deepEqual(supervisorQuotaQueryOptions(scope), {});
});
