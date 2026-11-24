import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildApplicationQueryParams,
  fetchKaprodiKpApplications,
  kaprodiReviewerKpErrorMessage,
} from '../src/services/kaprodiReviewerKp.js';
import api from '../src/services/api.js';

test('buildApplicationQueryParams preserves tahap and status while filtering invalid keys', () => {
  const params = {
    page: 2,
    limit: 25,
    tahap: 'ISCP',
    status: 'DALAM_REVIEW',
    q: 'sistem informasi',
    status_penugasan_reviewer: 'BELUM_ADA',
  };
  const result = buildApplicationQueryParams(params);

  assert.equal(result.tahap, 'ISCP');
  assert.equal(result.status, 'DALAM_REVIEW');
  assert.equal(result.page, 2);
  assert.equal(result.limit, 25);
  assert.equal(result.q, 'sistem informasi');
  assert.equal(result.status_penugasan_reviewer, 'BELUM_ADA');
});

test('fetchKaprodiKpApplications handles tahap by targeting /api/kaprodi/akademik/penugasan-reviewer and mapping status', async () => {
  const originalGet = api.get;
  let interceptedUrl = null;
  let interceptedParams = null;

  api.get = async (url, options) => {
    interceptedUrl = url;
    interceptedParams = options?.params;
    return { data: { data: { items: [], pagination: { total: 0 } } } };
  };

  try {
    // 1. Panggilan dengan tahap: 'ISCP' dan status_penugasan_reviewer: 'BELUM_ADA'
    await fetchKaprodiKpApplications({ tahap: 'ISCP', status_penugasan_reviewer: 'BELUM_ADA' });
    assert.equal(interceptedUrl, '/api/kaprodi/akademik/penugasan-reviewer');
    assert.equal(interceptedParams.tahap, 'ISCP');
    assert.equal(interceptedParams.status, 'BELUM_DITUGASKAN');
    assert.equal(interceptedParams.status_penugasan_reviewer, undefined, 'status_penugasan_reviewer must not be sent to workspace API');

    // 2. Panggilan default tanpa tahap (legacy KP)
    await fetchKaprodiKpApplications({ status_penugasan_reviewer: 'BELUM_ADA' });
    assert.equal(interceptedUrl, '/api/kaprodi/pengajuan');
    assert.equal(interceptedParams.status_penugasan_reviewer, 'BELUM_ADA');
    assert.equal(interceptedParams.tahap, undefined);
  } finally {
    api.get = originalGet;
  }
});

test('kaprodiReviewerKpErrorMessage correctly handles 409 Conflict and business lock codes', () => {
  const errFinalized = { response: { data: { error: { code: 'APPLICATION_FINALIZED' } } } };
  assert.equal(
    kaprodiReviewerKpErrorMessage(errFinalized),
    'Dosen Pembimbing sudah ditetapkan; penugasan Reviewer sudah dikunci.'
  );

  const errLocked = { response: { data: { error: { code: 'ASSIGNMENT_LOCKED' } } } };
  assert.equal(
    kaprodiReviewerKpErrorMessage(errLocked),
    'Pengajuan tidak dapat menerima penugasan baru pada status saat ini.'
  );

  const errDuplicate = { response: { data: { error: { code: 'REVIEWER_ALREADY_ASSIGNED' } } } };
  assert.equal(
    kaprodiReviewerKpErrorMessage(errDuplicate),
    'Dosen yang dipilih sudah ditugaskan sebagai Reviewer aktif pada pengajuan ini.'
  );

  const errSame = { response: { data: { error: { code: 'SAME_REVIEWER' } } } };
  assert.equal(
    kaprodiReviewerKpErrorMessage(errSame),
    'Reviewer pengganti harus dosen yang berbeda dari reviewer saat ini.'
  );

  const errNotAssignable = { response: { data: { error: { code: 'APPLICATION_NOT_ASSIGNABLE' } } } };
  assert.equal(
    kaprodiReviewerKpErrorMessage(errNotAssignable),
    'Pengajuan ini tidak dapat menerima penugasan Reviewer baru.'
  );
});
