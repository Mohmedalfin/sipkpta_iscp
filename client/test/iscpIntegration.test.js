import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../src/services/api.js';
import { readKaprodiWorkspaceContext } from '../src/services/academicStage.js';
import { fetchKaprodiFinalisasiKpList } from '../src/services/kaprodiFinalisasiKp.js';
import { canAssignReviewer, fetchKaprodiKpApplications } from '../src/services/kaprodiReviewerKp.js';
import { fetchBimbinganContext } from '../src/services/bimbinganMahasiswa.js';
import { fetchSupervisorBimbinganDetail } from '../src/services/bimbinganPembimbing.js';
import { bulkReviewPayload, fetchReviewerTasks } from '../src/services/reviewerProposal.js';
import { isRealtimeQuery } from '../src/services/realtimeQueries.js';

test('adapter ISCP memakai scope tahap dan meneruskan ID pengajuan yang dipilih', async (t) => {
  const adapter = api.defaults.adapter;
  const storage = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => null, removeItem() {} };
  t.after(() => { api.defaults.adapter = adapter; globalThis.sessionStorage = storage; });
  const requests = [];
  api.defaults.adapter = (config) => {
    requests.push({ url: config.url, params: config.params });
    return Promise.resolve({ config, status: 200, headers: {}, data: { success: true, data: {} } });
  };
  await fetchBimbinganContext({ stage: 'ISCP', applicationId: 3 });
  await fetchSupervisorBimbinganDetail(4, { stage: 'ISCP' });
  await fetchReviewerTasks({ page: 1 }, { stage: 'ISCP' });
  await fetchBimbinganContext();
  const context = readKaprodiWorkspaceContext(new URLSearchParams('tahap=ISCP&periode=12&pengajuan_id=3'));
  await fetchKaprodiKpApplications({ ...context, tahap: 'ISCP', status_penugasan_reviewer: 'SUDAH_ADA' });
  await fetchKaprodiFinalisasiKpList({ ...context, tahap: 'ISCP' });
  assert.deepEqual(readKaprodiWorkspaceContext(new URLSearchParams('periode=2147483648&pengajuan_id=3.5')), {});
  assert.deepEqual([{ id: 1 }, { id: 2, can_assign_reviewer: false }].filter(canAssignReviewer), [{ id: 1 }]);
  assert.deepEqual(requests, [
    { url: '/api/mahasiswa/pengajuan-iscp/bimbingan/konteks', params: { pengajuan_id: 3 } },
    { url: '/api/pembimbing/bimbingan-iscp/4', params: undefined },
    { url: '/api/reviewer/pengajuan', params: { page: 1, tahap: 'ISCP' } },
    { url: '/api/pengajuan/bimbingan/konteks', params: undefined },
    { url: '/api/kaprodi/akademik/penugasan-reviewer', params: {
      tahap: 'ISCP', periode: 12, pengajuan_id: 3, status: 'SUDAH_DITUGASKAN',
    } },
    { url: '/api/kaprodi/manajemen-pembimbing', params: { tahap: 'ISCP', periode: 12, pengajuan_id: 3 } },
  ]);
});

test('bulk Reviewer ISCP membawa versi proposal dan topik; event hanya memperbarui scope yang tepat', () => {
  const items = [{ pengajuan_id: 3, eligible_layak_bulk: true, versi_proposal: { id: 9, versi_topik_id: 11 } }];
  assert.deepEqual(bulkReviewPayload(items, 'ISCP').items,
    [{ pengajuan_id: 3, expected_dokumen_pengajuan_id: 9, expected_versi_topik_id: 11 }]);
  const change = [{ tahap: 'ISCP', type: 'pengajuan.review.updated', resource_id: 3 }];
  assert.equal(isRealtimeQuery(['reviewer-kp-list'], change), false);
  assert.equal(isRealtimeQuery(['reviewer-iscp-list'], change), true);
  assert.equal(isRealtimeQuery(['iscp-student-detail', '/api/mahasiswa/pengajuan-iscp/3'], change), true);
  assert.equal(isRealtimeQuery(['iscp-student-detail', '/api/mahasiswa/pengajuan-iscp/21'], change), false);
  assert.equal(isRealtimeQuery(['iscp-admin-list', { page: 1 }], change), true);
  assert.equal(isRealtimeQuery(['kaprodi-kp-list', { tahap: 'ISCP' }], change), true);
  assert.equal(isRealtimeQuery(['kaprodi-kp-list', { tahap: 'KP' }], change), false);
  assert.equal(isRealtimeQuery(['kaprodi-reviewer-detail', 3, 'ISCP'], change), true);
  assert.equal(isRealtimeQuery(['kaprodi-reviewer-detail', 3, 'KP'], change), false);
  assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-detail', 'ISCP', 3], change), true);
  assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-detail', 'ISCP', 21], change), false);
  assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-list', 'ISCP'], change), true);
  assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-list', 'KP'], change), false);
});
