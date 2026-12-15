import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { academicSettingsChange, academicSettingsKey } from '../src/services/academicSettingsQueries.js';
import { createEventParser } from '../src/services/realtime.js';
import { isRealtimeQuery } from '../src/services/realtimeQueries.js';

test('resource events invalidate only supported list/detail families', () => {
  const events = [{ type: 'pengajuan.assignment.updated', resource_id: 3 }];
  assert.equal(isRealtimeQuery(['reviewer-kp-list', {}], events), true);
  assert.equal(isRealtimeQuery(['admin-kp-list', { page: 2 }], events), true);
  assert.equal(isRealtimeQuery(['kp-reviews', 3], events), true);
  assert.equal(isRealtimeQuery(['kp-detail', 4], events), false);
  assert.equal(isRealtimeQuery(['unrelated-data', 3], events), false);
  assert.equal(isRealtimeQuery(['admin-kp-detail', 3], [{ type: 'unknown', resource_id: 3 }]), false);
});

test('warisan ISCP memperbarui beban Pembimbing pada periode dan cakupan yang sesuai', () => {
  const events = [{ type: 'pengajuan.review.updated', tahap: 'ISCP', periode_akademik_id: 8, resource_id: 3 }];
  const key = (kind, period, scope) => ['kaprodi-lecturer-quotas', kind, period, scope, {}];
  assert.equal(isRealtimeQuery(key('bimbingan', 8, 'ISCP'), events), true);
  assert.equal(isRealtimeQuery(key('bimbingan', 8, 'GABUNGAN'), events), true);
  assert.equal(isRealtimeQuery(key('bimbingan', 8, 'KP'), events), false);
  assert.equal(isRealtimeQuery(key('bimbingan', 9, 'ISCP'), events), false);
  assert.equal(isRealtimeQuery(key('Reviewer', 8, 'ISCP'), events), false);
});

test('SSE parser handles fragmented CRLF, multiple frames, comments and malformed JSON', () => {
  const events = [];
  const parse = createEventParser((type, data) => events.push({ type, data }));
  parse('event: ready\r');
  parse('\ndata: {}\r\n\r\n: heartbeat\n\nevent: change\ndata: {"resource_');
  parse('id":7}\n\nevent: change\ndata: invalid\n\nevent: change\ndata: {"resource_id":8}\n\n');
  assert.deepEqual(events, [{ type: 'ready', data: {} }, { type: 'change', data: { resource_id: 7 } },
    { type: 'change', data: { resource_id: 8 } }]);
});

test('query cache deduplicates reads and reconciliation can cancel stale in-flight data', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30000 } } });
  let calls = 0;
  const options = { queryKey: ['kp-reviews', 1], queryFn: async () => { calls++; return { version: 1 }; } };
  await Promise.all([client.fetchQuery(options), client.fetchQuery(options)]);
  assert.equal(calls, 1);
  await client.invalidateQueries({ queryKey: options.queryKey, refetchType: 'none' });
  await client.fetchQuery({ ...options, queryFn: async () => ({ version: 2 }) });
  assert.deepEqual(client.getQueryData(options.queryKey), { version: 2 });
  await client.invalidateQueries({ queryKey: options.queryKey, refetchType: 'none' });
  let aborted = false;
  const pending = client.fetchQuery({ ...options, queryFn: ({ signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => { aborted = true; reject(new Error('Aborted stale request.')); }, { once: true });
  }) });
  await client.cancelQueries({ queryKey: options.queryKey });
  // Cancellation with cached data reverts to that data instead of rejecting.
  assert.deepEqual(await pending, { version: 2 });
  assert.equal(aborted, true);
  await client.invalidateQueries({ queryKey: options.queryKey, refetchType: 'none' });
  await client.fetchQuery({ ...options, queryFn: async () => ({ version: 3 }) });
  assert.deepEqual(client.getQueryData(options.queryKey), { version: 3 });
  client.clear();
});

test('notification events invalidate inbox only; reconnect refreshes active notification queries', () => {
  const event = [{ type: 'notifikasi.updated', resource_id: 0 }];
  assert.equal(isRealtimeQuery(['notifications', 'count'], event), true);
  assert.equal(isRealtimeQuery(['notifications', 'list', 2], event), true);
  assert.equal(isRealtimeQuery(['kp-reviews', 3], event), false);
  assert.equal(isRealtimeQuery(['notifications', 'count'], null), true);
});

test('finalization list and summary respond to review, administration and assignment events', () => {
  for (const type of ['pengajuan.review.updated', 'pengajuan.administration.updated', 'pengajuan.assignment.updated']) {
    const events = [{ type, resource_id: 9 }];
    assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-list', {}], events), true);
    assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-summary'], events), true);
    assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-detail', 9], events), true);
    assert.equal(isRealtimeQuery(['kaprodi-finalisasi-kp-detail', 10], events), false);
  }
});

test('detail dosen disegarkan hanya untuk perubahan penugasan pada konteks yang sesuai', () => {
  const detail = (scope) => ['kaprodi-supervisor-guidance', 7, scope, 12];
  const assignment = { type: 'pengajuan.assignment.updated', periode_akademik_id: 7, tahap: 'ISCP' };
  assert.equal(isRealtimeQuery(detail('ISCP'), [assignment]), true);
  assert.equal(isRealtimeQuery(detail('GABUNGAN'), [assignment]), true);
  assert.equal(isRealtimeQuery(detail('KP'), [assignment]), false);
  assert.equal(isRealtimeQuery(detail('ISCP'), [{ ...assignment, periode_akademik_id: 8 }]), false);
  assert.equal(isRealtimeQuery(detail('ISCP'), [{ ...assignment, type: 'pengajuan.review.updated' }]), false);
});

test('kuota Reviewer disegarkan untuk penugasan pada cakupan dan periode yang sama', () => {
  const key = (period, scope) => ['kaprodi-lecturer-quotas', 'Reviewer', period, scope];
  const event = { type: 'pengajuan.assignment.updated', tahap: 'ISCP', periode_akademik_id: 8 };
  assert.equal(isRealtimeQuery(key(8, 'ISCP'), [event]), true);
  assert.equal(isRealtimeQuery(key(8, 'GABUNGAN'), [event]), true);
  assert.equal(isRealtimeQuery(key(8, 'KP'), [event]), false);
  assert.equal(isRealtimeQuery(key(7, 'ISCP'), [event]), false);
  assert.equal(isRealtimeQuery(key(8, 'ISCP'), [{ ...event, type: 'pengajuan.review.updated' }]), false);
});

test('academic settings reuse fresh lookup data and refresh only related queries', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30000 } } });
  const requirement = academicSettingsKey('requirements', { periode: 5, tahap: 2, jenis_pengajuan: 'REGULER' });
  const otherStage = academicSettingsKey('requirements', { periode: 5, tahap: 3, jenis_pengajuan: 'REGULER' });
  const docs = academicSettingsKey('documents', { page: 1, limit: 100, search: '' });
  assert.deepEqual(docs, academicSettingsKey('documents', { limit: 100 }));
  assert.notDeepEqual(docs, academicSettingsKey('documents', { limit: 100, page: 2 }));
  let calls = 0;
  const queryFn = async () => { calls++; return ['cached']; };
  try {
    for (const queryKey of [requirement, otherStage, docs]) await client.fetchQuery({ queryKey, queryFn });
    await client.fetchQuery({ queryKey: academicSettingsKey('documents', { limit: 100 }), queryFn });
    assert.equal(calls, 3);
    const change = academicSettingsChange('requirements', {
      id: 1, periode_akademik_id: 5, tahap_akademik_id: 2, jenis_pengajuan: 'REGULER',
    });
    await client.invalidateQueries({ predicate: ({ queryKey }) => isRealtimeQuery(queryKey, [change]) });
    assert.equal(calls, 3, 'Inactive lists are only marked stale.');
    assert.deepEqual(client.getQueryData(requirement), ['cached']);
    assert.equal(client.getQueryState(requirement).isInvalidated, true);
    assert.equal(client.getQueryState(otherStage).isInvalidated, false);
    assert.equal(client.getQueryState(docs).isInvalidated, false);
    const scheduleChange = academicSettingsChange('schedules', { id: 1 });
    assert.equal(isRealtimeQuery(academicSettingsKey('availability', { stage: 'KP' }), [scheduleChange]), true);
    assert.equal(isRealtimeQuery(academicSettingsKey('periods'), [scheduleChange]), true);
    assert.equal(isRealtimeQuery(academicSettingsKey('curriculum'), [scheduleChange]), false);
    assert.equal(isRealtimeQuery(requirement, [academicSettingsChange('documents', { id: 1 })]), true);
  } finally { client.clear(); }
});
