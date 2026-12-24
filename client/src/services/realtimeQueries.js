import { ACADEMIC_SETTINGS_QUERY, academicSettingsQueryAffected } from './academicSettingsQueries.js';
import { REVIEWER_DETAIL_FAMILY, REVIEWER_HISTORY_QUERY, REVIEWER_LIST_FAMILIES } from './reviewerQueries.js';

export const BIMBINGAN_QUERY = Object.freeze({
  context: 'bimbingan-context',
  list: 'bimbingan-list',
  detail: 'bimbingan-detail',
  progress: 'bimbingan-progress',
  taCompletion: 'bimbingan-ta-completion',
});

export const BIMBINGAN_SUPERVISOR_QUERY = Object.freeze({
  list: 'bimbingan-pembimbing-list',
  summary: 'bimbingan-pembimbing-summary',
  detail: 'bimbingan-pembimbing-detail',
  roster: 'bimbingan-pembimbing-mahasiswa',
  student: 'bimbingan-pembimbing-mahasiswa-detail',
});

export const SUPERVISOR_COMPLETION_QUERY = Object.freeze({
  list: 'penyelesaian-pembimbing-list',
  detail: 'penyelesaian-pembimbing-detail',
});

export const ADMIN_ISCP_LIST_QUERY = 'iscp-admin-list';
export const ADMIN_TA_LIST_QUERY = 'ta-admin-list';

const families = ['kp-reviews', 'kp-detail', 'admin-kp-list', 'kaprodi-kp-list',
  'admin-kp-detail', 'kaprodi-kp-detail', 'kaprodi-reviewer-detail',
  'kaprodi-finalisasi-kp-list', 'kaprodi-finalisasi-kp-summary', 'kaprodi-finalisasi-kp-detail'];

const applicationChanges = ['pengajuan.review.updated', 'pengajuan.administration.updated', 'pengajuan.assignment.updated'];
export const STUDENT_DASHBOARD_QUERY = 'student-dashboard';
export const ACADEMIC_HISTORY_QUERY = 'academic-history';
export const STUDENT_EXTENSION_QUERY = Object.freeze({
  eligibility: 'perpanjangan-eligibility',
  requirements: 'perpanjangan-requirements',
});
const extensionEligibilityFamilies = new Set(Object.values(STUDENT_EXTENSION_QUERY));
const prerequisiteStages = { ISCP: 'KP', TA: 'ISCP' };
const iscpFamilies = new Set(['iscp-student-list', 'iscp-student-detail', 'iscp-history',
  'iscp-eligibility', ADMIN_ISCP_LIST_QUERY, 'iscp-admin-detail', 'iscp-assignment-list', 'iscp-assignment-detail',
  'iscp-supervisor-list', 'iscp-supervisor-detail',
  'iscp-student-completion', 'iscp-ta']);

const studentGuidanceFamilies = new Set([
  ...Object.values(BIMBINGAN_QUERY), 'iscp-student-completion', 'iscp-ta',
]);

/** Reads that realtime events keep fresh may stay cached longer than the client default. */
export const LIVE_DETAIL_STALE_TIME_MS = 120_000;

/** Cache options for a detail read: a longer `staleTime` only when realtime events refresh its family. */
export function detailCacheOptions(queryKey) {
  return isRealtimeQuery(queryKey) ? { staleTime: LIVE_DETAIL_STALE_TIME_MS } : {};
}

export function shouldSyncOnInitialRealtimeConnection({ queryKey, state }, events) {
  const [family, , , applicationIds] = queryKey;
  const isGuidanceRead = family === STUDENT_DASHBOARD_QUERY || studentGuidanceFamilies.has(family) ||
    extensionEligibilityFamilies.has(family) || family === ACADEMIC_SETTINGS_QUERY ||
    family === BIMBINGAN_SUPERVISOR_QUERY.roster || family === BIMBINGAN_SUPERVISOR_QUERY.student ||
    (family === BIMBINGAN_SUPERVISOR_QUERY.list && Array.isArray(applicationIds));
  const isInitialRead = isGuidanceRead && state.data === undefined && state.fetchStatus === 'fetching';
  return isInitialRead ? isRealtimeQuery(queryKey, events) : isRealtimeQuery(queryKey);
}

export function isRealtimeQuery(key, events = null, data) {
  if (key[0] === ACADEMIC_SETTINGS_QUERY) {
    return !events || events.some((event) => academicSettingsQueryAffected(key, event));
  }
  if (key[0] === 'kaprodi-supervisor-guidance' || key[0] === 'kaprodi-reviewer-workload') {
    return !events || events.some((event) =>
      event.type === 'pengajuan.assignment.updated' &&
      event.periode_akademik_id === Number(key[1]) &&
      (key[2] === 'GABUNGAN' || key[2] === (event.tahap ?? 'KP')));
  }
  if (key[0] === 'kaprodi-lecturer-quotas' && key[1] === 'bimbingan') {
    return !events || events.some((event) =>
      event.periode_akademik_id === Number(key[2]) &&
      (key[3] === 'GABUNGAN' || key[3] === (event.tahap ?? 'KP')) &&
      (event.type === 'pengajuan.assignment.updated' ||
        ['ISCP', 'TA'].includes(event.tahap) && applicationChanges.includes(event.type)));
  }
  if (key[0] === ADMIN_TA_LIST_QUERY) {
    return !events || events.some((event) => event.tahap === 'TA' && event.type === 'pengajuan.administration.updated');
  }
  const reviewerStage = Object.keys(REVIEWER_LIST_FAMILIES).find((stage) => REVIEWER_LIST_FAMILIES[stage] === key[0]);
  if (reviewerStage) {
    return !events || events.some((event) => (event.tahap ?? 'KP') === reviewerStage &&
      (applicationChanges.includes(event.type) || reviewerStage === 'ISCP' && event.type === 'bimbingan.updated'));
  }
  if (key[0] === REVIEWER_DETAIL_FAMILY) {
    return !events || events.some((event) => (event.tahap ?? 'KP') === key[1] &&
      String(event.resource_id) === String(key[2]) && applicationChanges.includes(event.type));
  }
  if (key[0] === 'ta-history' || key[0] === 'ta-student-detail' || key[0] === 'ta-admin-detail') {
    return !events || events.some((event) => event.tahap === 'TA' &&
      applicationChanges.includes(event.type) && String(key[1]) === String(event.resource_id));
  }
  if (iscpFamilies.has(key[0])) {
    return !events || events.some((event) => {
      if (event.tahap !== 'ISCP' || ![...applicationChanges, 'bimbingan.updated'].includes(event.type)) return false;
      if (!key[0].includes('detail') && key[0] !== 'iscp-history' && key[0] !== 'iscp-student-completion') return true;
      return key[1] === event.resource_id || String(key[1]).split('/').includes(String(event.resource_id));
    });
  }
  if (key[0] === BIMBINGAN_QUERY.context) {
    const [, stage = 'KP', selectedId] = key;
    return !events || events.some((event) => (event.tahap ?? 'KP') === stage &&
      (stage !== 'TA' || !selectedId || String(event.resource_id) === String(selectedId)) &&
      (event.type === 'pengajuan.assignment.updated' || event.type === 'pengajuan.administration.updated' ||
        stage !== 'KP' && ['pengajuan.review.updated', 'bimbingan.updated'].includes(event.type)));
  }
  if (extensionEligibilityFamilies.has(key[0])) {
    const [, stage] = key;
    return !events || events.some((event) => {
      const eventStage = event.tahap ?? 'KP';
      if (event.type === 'bimbingan.updated') {
        return eventStage === stage || eventStage === prerequisiteStages[stage];
      }
      return eventStage === stage &&
        ['pengajuan.administration.updated', 'pengajuan.assignment.updated'].includes(event.type);
    });
  }
  if (key[0] === REVIEWER_HISTORY_QUERY) {
    return !events || events.some((event) => applicationChanges.includes(event.type));
  }
  if (key[0] === ACADEMIC_HISTORY_QUERY) {
    return !events || events.some((event) => applicationChanges.includes(event.type) || event.type === 'bimbingan.updated');
  }
  if (key[0] === STUDENT_DASHBOARD_QUERY) {
    const [, stage, source] = key;
    const prerequisite = source === 'eligibility' ? prerequisiteStages[stage] : undefined;
    return !events || events.some((event) => {
      const eventStage = event.tahap ?? 'KP';
      if (eventStage === prerequisite) return event.type === 'bimbingan.updated';
      return eventStage === stage && (applicationChanges.includes(event.type) || event.type === 'bimbingan.updated');
    });
  }
  if ([BIMBINGAN_QUERY.list, BIMBINGAN_QUERY.detail, BIMBINGAN_QUERY.progress].includes(key[0])) {
    const [, applicationId, , stage = 'KP'] = key;
    return !events || events.some((event) => (event.tahap ?? 'KP') === stage &&
      event.resource_id === applicationId &&
      ['bimbingan.updated', 'bimbingan.draft.updated'].includes(event.type));
  }
  if (key[0] === BIMBINGAN_QUERY.taCompletion) {
    return !events || events.some((event) => event.tahap === 'TA' &&
      event.resource_id === key[1] && event.type === 'bimbingan.updated');
  }
  if (key[0] === BIMBINGAN_SUPERVISOR_QUERY.roster || key[0] === BIMBINGAN_SUPERVISOR_QUERY.student) {
    return !events || events.some((event) => (event.tahap ?? 'KP') === key[1] &&
      event.type === 'bimbingan.updated' && (key[0] === BIMBINGAN_SUPERVISOR_QUERY.roster ||
        !data || data.pengajuan.some(({ id }) => id === event.resource_id)));
  }
  if (key[0] === BIMBINGAN_SUPERVISOR_QUERY.list || key[0] === BIMBINGAN_SUPERVISOR_QUERY.summary ||
      key[0] === BIMBINGAN_SUPERVISOR_QUERY.detail) {
    const detail = key[0] === BIMBINGAN_SUPERVISOR_QUERY.detail;
    const stage = key[detail ? 3 : key[0] === BIMBINGAN_SUPERVISOR_QUERY.list ? 2 : 1] ?? 'KP';
    return !events || events.some((event) => (event.tahap ?? 'KP') === stage &&
      event.type === 'bimbingan.updated' && (detail
        ? event.resource_id === key[1]
        : key[0] !== BIMBINGAN_SUPERVISOR_QUERY.list || !key[3] || key[3].includes(event.resource_id)));
  }
  if (key[0] === SUPERVISOR_COMPLETION_QUERY.list || key[0] === SUPERVISOR_COMPLETION_QUERY.detail) {
    return !events || events.some((event) => (event.tahap ?? 'KP') === key[1] &&
      (event.type === 'bimbingan.updated' || applicationChanges.includes(event.type)) &&
      (key[0] === SUPERVISOR_COMPLETION_QUERY.list || event.resource_id === key[2]));
  }
  if (events && key[0] !== 'notifications') {
    const kaprodiTa = (key[0] === 'kaprodi-kp-list' && key[1]?.tahap === 'TA') ||
      (['kaprodi-reviewer-detail', 'kaprodi-finalisasi-kp-list', 'kaprodi-finalisasi-kp-summary', 'kaprodi-finalisasi-kp-detail'].includes(key[0]) && key.includes('TA'));
    const isIscp = key.includes('ISCP') || (key[0] === 'kaprodi-kp-list' && key[1]?.tahap === 'ISCP');
    const stage = kaprodiTa ? 'TA' : isIscp ? 'ISCP' : 'KP';
    events = events.filter((event) => (event.tahap ?? 'KP') === stage);
  }
  if (key[0] === 'notifications') return !events || events.some((event) => event.type === 'notifikasi.updated');
  if (!families.includes(key[0])) return false;
  if (!events) return true;
  return events.some((event) => {
    if (!applicationChanges.includes(event.type)) return false;
    if (key[0].endsWith('-list') || key[0].endsWith('-summary')) return true;
    const applicationId = key[0] === 'kaprodi-finalisasi-kp-detail' && key.length > 2 ? key[2] : key[1];
    return applicationId === event.resource_id;
  });
}
