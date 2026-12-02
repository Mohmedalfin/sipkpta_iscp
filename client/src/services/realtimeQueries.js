export const BIMBINGAN_QUERY = Object.freeze({
  context: 'bimbingan-context',
  list: 'bimbingan-list',
  detail: 'bimbingan-detail',
});

export const BIMBINGAN_SUPERVISOR_QUERY = Object.freeze({
  list: 'bimbingan-pembimbing-list',
  summary: 'bimbingan-pembimbing-summary',
  detail: 'bimbingan-pembimbing-detail',
});

export const ADMIN_ISCP_LIST_QUERY = 'iscp-admin-list';
export const ADMIN_TA_LIST_QUERY = 'ta-admin-list';

const families = ['kp-reviews', 'kp-detail', 'admin-kp-list', 'kaprodi-kp-list',
  'reviewer-kp-list', 'admin-kp-detail', 'kaprodi-kp-detail', 'kaprodi-reviewer-detail',
  'kaprodi-finalisasi-kp-list', 'kaprodi-finalisasi-kp-summary', 'kaprodi-finalisasi-kp-detail'];

const applicationChanges = ['pengajuan.review.updated', 'pengajuan.administration.updated', 'pengajuan.assignment.updated'];
const iscpFamilies = new Set(['iscp-student-list', 'iscp-student-detail', 'iscp-history',
  'iscp-eligibility', ADMIN_ISCP_LIST_QUERY, 'iscp-admin-detail', 'iscp-assignment-list', 'iscp-assignment-detail',
  'iscp-supervisor-list', 'iscp-supervisor-detail', 'iscp-completion-list', 'iscp-completion-detail',
  'iscp-student-completion', 'iscp-ta', 'reviewer-iscp-list']);

export function isRealtimeQuery(key, events = null) {
  if (key[0] === 'kaprodi-supervisor-guidance' || key[0] === 'kaprodi-reviewer-quota-assignments') {
    return !events || events.some((event) =>
      event.type === 'pengajuan.assignment.updated' &&
      event.periode_akademik_id === Number(key[1]) &&
      (key[2] === 'GABUNGAN' || key[2] === (event.tahap ?? 'KP')));
  }
  if (key[0] === 'kaprodi-lecturer-quotas' && ['bimbingan', 'Reviewer'].includes(key[1])) {
    return !events || events.some((event) =>
      event.periode_akademik_id === Number(key[2]) &&
      (key[3] === 'GABUNGAN' || key[3] === (event.tahap ?? 'KP')) &&
      (event.type === 'pengajuan.assignment.updated' ||
        key[1] === 'bimbingan' && ['ISCP', 'TA'].includes(event.tahap) && applicationChanges.includes(event.type)));
  }
  if (key[0] === ADMIN_TA_LIST_QUERY) {
    return !events || events.some((event) => event.tahap === 'TA' && event.type === 'pengajuan.administration.updated');
  }
  if (key[0] === 'ta-history' || key[0] === 'ta-student-detail') {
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
  if (events && key[0] !== 'notifications') {
    const kaprodiTa = (key[0] === 'kaprodi-kp-list' && key[1]?.tahap === 'TA') ||
      (['kaprodi-reviewer-detail', 'kaprodi-finalisasi-kp-list', 'kaprodi-finalisasi-kp-summary', 'kaprodi-finalisasi-kp-detail'].includes(key[0]) && key.includes('TA'));
    const isIscp = key.includes('ISCP') || (key[0] === 'kaprodi-kp-list' && key[1]?.tahap === 'ISCP');
    const stage = kaprodiTa ? 'TA' : isIscp ? 'ISCP' : 'KP';
    events = events.filter((event) => (event.tahap ?? 'KP') === stage);
  }
  if (key[0] === 'notifications') return !events || events.some((event) => event.type === 'notifikasi.updated');
  if (key[0] === BIMBINGAN_QUERY.context) {
    return !events || events.some((event) => event.type === 'pengajuan.assignment.updated' ||
      event.type === 'pengajuan.administration.updated' || key[1] === 'ISCP' &&
      ['pengajuan.review.updated', 'bimbingan.updated'].includes(event.type));
  }
  if (key[0] === BIMBINGAN_QUERY.list || key[0] === BIMBINGAN_QUERY.detail) {
    return !events || events.some((event) => event.resource_id === key[1] &&
      (event.type === 'bimbingan.updated' || event.type === 'bimbingan.draft.updated'));
  }
  if (key[0] === BIMBINGAN_SUPERVISOR_QUERY.list || key[0] === BIMBINGAN_SUPERVISOR_QUERY.summary) {
    return !events || events.some((event) => event.type === 'bimbingan.updated');
  }
  if (key[0] === BIMBINGAN_SUPERVISOR_QUERY.detail) {
    return !events || events.some((event) => event.type === 'bimbingan.updated' && event.resource_id === key[1]);
  }
  if (!families.includes(key[0])) return false;
  if (!events) return true;
  return events.some((event) => {
    if (!applicationChanges.includes(event.type)) return false;
    if (key[0].endsWith('-list') || key[0].endsWith('-summary')) return true;
    const applicationId = key[0] === 'kaprodi-finalisasi-kp-detail' && key.length > 2 ? key[2] : key[1];
    return applicationId === event.resource_id;
  });
}
