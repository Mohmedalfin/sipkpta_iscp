import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../src/services/api.js';
import {
  KAPRODI_QUOTA_SCOPES, KAPRODI_WORKSPACE_STAGES, readKaprodiWorkspaceStage,
  supervisorSourceStage, withKaprodiWorkspacePeriod,
} from '../src/services/academicStage.js';
import {
  downloadProposalDocument, fetchDispositionSchedules, fetchKaprodiFinalisasiKpDetail,
  fetchKaprodiFinalisasiKpList, fetchSupervisorCandidates, fetchSupervisorGuidance,
  publishSupervisorDrafts, retrySupervisorInheritance, saveSupervisorDraft,
} from '../src/services/kaprodiFinalisasiKp.js';
import {
  fetchKaprodiKpApplications, fetchKaprodiKpDetail, fetchReviewerCandidates,
  fetchReviewerWorkloadAssignments, publishReviewerDrafts, saveReviewerDraft,
} from '../src/services/kaprodiReviewerKp.js';
import { isRealtimeQuery } from '../src/services/realtimeQueries.js';
import { getTaSupervisorReadiness } from '../src/components/kaprodi/manajemen-pembimbing/taSupervisorReadiness.js';

test('Kaprodi stage selection retains TA and identifies ISCP as the inheritance source', () => {
  assert.deepEqual(KAPRODI_WORKSPACE_STAGES, ['KP', 'ISCP', 'TA']);
  assert.equal(readKaprodiWorkspaceStage('TA'), 'TA');
  assert.equal(readKaprodiWorkspaceStage('ISCP'), 'ISCP');
  assert.equal(readKaprodiWorkspaceStage('unknown'), 'KP');
  assert.equal(supervisorSourceStage('TA'), 'ISCP');
  assert.equal(supervisorSourceStage('ISCP'), 'KP');
});

test('changing the Kaprodi period preserves stage and clears the application filter', () => {
  assert.deepEqual(KAPRODI_QUOTA_SCOPES, ['KP', 'ISCP', 'TA', 'GABUNGAN']);
  const current = new URLSearchParams({ tahap: 'TA', pengajuan_id: '8', periode: '4' });
  assert.equal(withKaprodiWorkspacePeriod(current, '5').toString(), 'tahap=TA&periode=5');
  assert.equal(withKaprodiWorkspacePeriod(current, '').toString(), 'tahap=TA');
  assert.equal(current.get('pengajuan_id'), '8');
});

test('TA supervisor readiness distinguishes unfinished ISCP, review, and manual replacement restrictions', () => {
  const { gates, notices } = getTaSupervisorReadiness({
    reasons: ['BUKTI_ISCP_TIDAK_KONSISTEN', 'REVIEW_TERKINI_BELUM_LAYAK'],
    alasan_aksi_tidak_tersedia: ['BUKTI_ISCP_TIDAK_KONSISTEN', 'SUPERVISION_STARTED'],
  });
  assert.deepEqual(gates.filter((gate) => !gate.passed).map((gate) => gate.id), ['ISCP_COMPLETION', 'REVIEW']);
  assert.equal(notices.length, 2);
  assert.match(notices[1], /terkunci/);
});

test('Kaprodi TA sends the correct stage, snapshots and quota scope for both workspaces', async (t) => {
  const originals = { get: api.get, put: api.put, post: api.post };
  t.after(() => Object.assign(api, originals));
  const calls = [];
  api.get = async (url, config) => {
    calls.push({ method: 'get', url, params: config?.params, responseType: config?.responseType });
    return { data: { data: { items: [], item: { id: 8 }, pagination: { total: 0 } } } };
  };
  for (const method of ['put', 'post']) {
    api[method] = async (url, body, config) => {
      calls.push({ method, url, body, params: config?.params });
      return { data: { data: { total: 1 } } };
    };
  }

  const reviewer = '/api/kaprodi/akademik/penugasan-reviewer';
  const supervisor = '/api/kaprodi/manajemen-pembimbing';
  await fetchKaprodiKpApplications({ tahap: 'TA', periode: 4 });
  await fetchKaprodiKpDetail(8, { stage: 'TA' });
  await fetchReviewerCandidates({ pengajuan_id: 8, limit: 100 }, { stage: 'TA' });
  await saveReviewerDraft('TA', 8, [5], 'reviewer-snapshot');
  await publishReviewerDrafts('TA', [{ id: 8, draf_reviewer: { snapshot: 'reviewer-publish' } }], null);
  await fetchKaprodiFinalisasiKpList({ tahap: 'TA', status_finalisasi: 'SIAP_DIWARISKAN' });
  await fetchKaprodiFinalisasiKpDetail(8, { stage: 'TA' });
  await fetchDispositionSchedules('TA');
  await fetchSupervisorCandidates({ pengajuan_id: 8, limit: 100 }, { stage: 'TA' });
  await retrySupervisorInheritance(8, 'TA');
  await saveSupervisorDraft('TA', 8, 5, 'supervisor-snapshot');
  await publishSupervisorDrafts('TA', [{ id: 8, draf_pembimbing: { snapshot: 'supervisor-publish' } }], 'Penggantian pembimbing.');
  await downloadProposalDocument(8, 3, { stage: 'TA' });
  await fetchSupervisorGuidance(4, 5, { cakupan: 'TA' });
  await fetchReviewerWorkloadAssignments(4, 5, { cakupan: 'TA' });

  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
    ['get', reviewer], ['get', reviewer + '/8'], ['get', reviewer + '/kandidat'],
    ['put', reviewer + '/8/draf'], ['post', reviewer + '/tetapkan'],
    ['get', supervisor], ['get', supervisor + '/8'], ['get', supervisor + '/jadwal'],
    ['get', supervisor + '/8/kandidat'], ['post', supervisor + '/8/wariskan-ulang'],
    ['put', supervisor + '/8/draf'], ['post', supervisor + '/tetapkan'],
    ['get', reviewer + '/8/dokumen/3/file'],
    ['get', supervisor + '/kuota/4/dosen/5/bimbingan'],
    ['get', reviewer + '/beban/4/dosen/5/penugasan'],
  ]);
  for (const call of calls.slice(0, 13)) assert.equal(call.params.tahap, 'TA');
  for (const call of calls.slice(13)) assert.equal(call.params.cakupan, 'TA');
  assert.deepEqual(calls[3].body, { dosen_ids: [5], snapshot: 'reviewer-snapshot' });
  assert.deepEqual(calls[11].body.items, [{ id: 8, snapshot: 'supervisor-publish' }]);
  assert.equal(calls[11].body.alasan, 'Penggantian pembimbing.');
  assert.equal(calls[12].responseType, 'blob');
});

test('TA realtime changes invalidate only the relevant Kaprodi stage and application', () => {
  const events = [{ tahap: 'TA', resource_id: 8, periode_akademik_id: 4, type: 'pengajuan.assignment.updated' }];
  const reviewerList = (tahap) => ['kaprodi-kp-list', { tahap }];
  assert.equal(isRealtimeQuery(reviewerList('TA'), events), true);
  assert.equal(isRealtimeQuery(reviewerList('ISCP'), events), false);
  assert.equal(isRealtimeQuery(reviewerList('KP'), events), false);
  assert.equal(isRealtimeQuery(['kaprodi-reviewer-detail', 8, 'TA'], events), true);
  assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-detail', 'TA', 8], events), true);
  assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-detail', 'TA', 9], events), false);
  assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-summary', 'ISCP'], events), false);
  assert.equal(isRealtimeQuery(['kaprodi-lecturer-quotas', 'bimbingan', 4, 'TA'], events), true);
});

