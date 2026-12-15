import { useQuery } from '@tanstack/react-query';
import useStudentPersonalData from './useStudentPersonalData.js';
import { fetchBimbinganContext, fetchBimbinganProgress, fetchGuidanceCompletion, fetchTaGuidanceCompletion } from '../services/bimbinganMahasiswa.js';
import { fetchAcademicAvailability, fetchSupervisorDispositionNotice } from '../services/academicSettings.js';
import { iscpApplicationApi } from '../services/pengajuanIscp.js';
import { getKpFormOptions, getKpReviews } from '../services/pengajuanKp.js';
import { taApplicationApi } from '../services/pengajuanTa.js';
import { BIMBINGAN_QUERY, STUDENT_DASHBOARD_QUERY } from '../services/realtimeQueries.js';
import { hasCurrentProposalRejection, selectIscpApplication, selectIscpPeriod, shouldReadCurrentProposalReviews } from '../utils/iscpForm.js';
import { selectKpApplication } from '../utils/kpForm.js';
import { awaitingSupervisorAssignment, dashboardSchedule, dashboardStep, nextDashboardAction,
  resolveDashboardStage, selectDashboardDisposition } from '../utils/studentDashboard.js';
import { useDashboardApplicationDetail, useDashboardApplicationLists, useDashboardRecords } from './useStudentDashboardRecords.js';

async function getDashboardKpOptions({ signal }) {
  try {
    return await getKpFormOptions('KP', { signal });
  } catch (error) {
    const code = error.response?.data?.error?.code;
    if (['KP_CONFIGURATION_AMBIGUOUS', 'KP_REQUIREMENTS_INCOMPLETE'].includes(code)) return { unavailable: code };
    throw error;
  }
}

function useDashboardSource(stage, source, queryFn, enabled = true) {
  return useQuery({
    queryKey: [STUDENT_DASHBOARD_QUERY, stage, source], queryFn, enabled, refetchOnMount: 'always',
  });
}

export default function useStudentDashboard() {
  const iscp = useDashboardSource('ISCP', 'eligibility', iscpApplicationApi.getEligibility);
  const kpCompleted = iscp.data?.is_prasyarat_kp_terpenuhi;
  const ta = useDashboardSource('TA', 'eligibility', taApplicationApi.getEligibility, kpCompleted === true);
  const iscpCompleted = ta.data?.basic_prerequisite_met;
  const stage = resolveDashboardStage(kpCompleted, iscpCompleted);
  const isKp = stage === 'KP';
  const isTa = stage === 'TA';
  const api = isTa ? taApplicationApi : iscpApplicationApi;

  const kp = useDashboardSource('KP', 'options', getDashboardKpOptions, isKp);
  const eligibility = isKp ? kp : isTa ? ta : iscp;
  const period = isKp ? kp.data?.periode : selectIscpPeriod(isTa ? ta.data?.periode_ta : iscp.data?.periode_iscp);
  const lists = useDashboardApplicationLists();
  const list = lists[stage];
  const selected = isKp
    ? selectKpApplication(list?.data ?? [], period?.id ?? null)
    : selectIscpApplication(list?.data, period?.periode?.id ?? null).selected;
  const id = !stage ? undefined : isKp ? selected?.id : period?.pengajuan_id ?? selected?.id;
  const detail = useDashboardApplicationDetail(stage, id, !isKp || kp.data !== undefined);
  const application = detail.data ?? selected;
  const status = application?.status_pengajuan;
  const completingTaId = isTa && (application?.status_pengerjaan === 'SELESAI' ? id :
    list?.data?.find((item) => item.status_pengerjaan === 'SELESAI')?.id);
  const completion = useQuery({
    queryKey: [BIMBINGAN_QUERY.taCompletion, completingTaId || null],
    queryFn: ({ signal }) => fetchTaGuidanceCompletion(completingTaId, { signal }),
    enabled: Boolean(completingTaId),
  });
  const taCompleted = completion.data?.sudah_acc === true;

  const finalization = application?.finalisasi;
  const reviewRequired = isKp
    ? ['DIAJUKAN', 'ACC'].includes(status) : shouldReadCurrentProposalReviews(application);
  const kpReviews = useQuery({
    queryKey: ['kp-reviews', id],
    queryFn: ({ signal }) => getKpReviews(id, { signal }),
    enabled: Boolean(id && isKp && reviewRequired),
  });
  const history = useQuery({
    queryKey: [isTa ? 'ta-history' : 'iscp-history', id],
    queryFn: ({ signal }) => api.getHistory(id, { signal }),
    enabled: Boolean(id && !isKp && status && status !== 'DRAFT'),
  });
  const reviews = isKp ? kpReviews : history;
  const proposalRevision = reviewRequired && !reviews.isError && (isKp
    ? Boolean(reviews.data?.dokumen_pengajuan_id && reviews.data.items?.some((item) =>
      item.status_penugasan === 'AKTIF' && item.hasil_versi_terkini === 'TIDAK_LAYAK'))
    : hasCurrentProposalRejection(application, reviews.data));

  const historicalGuidancePossible = (!status || status === 'DRAFT') &&
    list?.data?.some((item) => item.status_pengajuan === 'ACC');
  const guidanceEnabled = Boolean(stage && !taCompleted && !proposalRevision &&
    (historicalGuidancePossible || status === 'ACC' || finalization?.bimbingan_terbuka === true));
  const guidanceSelection = historicalGuidancePossible || isKp ? null : id;
  const guidance = useQuery({
    queryKey: [BIMBINGAN_QUERY.context, stage, guidanceSelection ? String(guidanceSelection) : null],
    queryFn: ({ signal }) => fetchBimbinganContext({ signal, stage, applicationId: guidanceSelection }),
    enabled: guidanceEnabled,
    select: (data) => data?.bimbingan_aktif && data.pembimbing?.dosen &&
      (!guidanceSelection || data.id === guidanceSelection) ? data : null,
  });
  const guidanceId = guidanceEnabled ? guidance.data?.id : undefined;
  const progress = useQuery({
    queryKey: [BIMBINGAN_QUERY.progress, guidanceId, null, stage],
    queryFn: ({ signal }) => fetchBimbinganProgress(guidanceId, { signal, stage }),
    enabled: Boolean(guidanceId),
  });
  const guidanceProof = useQuery({
    queryKey: isTa ? [BIMBINGAN_QUERY.taCompletion, guidanceId] : stage === 'ISCP'
      ? ['iscp-student-completion', '/api/mahasiswa/penyelesaian-iscp/' + guidanceId, undefined]
      : [STUDENT_DASHBOARD_QUERY, stage, 'completion', guidanceId],
    queryFn: ({ signal }) => fetchGuidanceCompletion(stage, guidanceId, { signal }),
    enabled: Boolean(guidanceId),
  });

  const needsIdentity = isKp && kp.isSuccess && !kp.data?.data_diri &&
    list.isSuccess && (!application || status === 'DRAFT');
  const identity = useStudentPersonalData({ enabled: needsIdentity });
  const trackingQueries = [
    ...(list && !period?.pengajuan_id ? [list] : []),
    ...(id ? [detail] : []),
    ...(completingTaId ? [completion] : []),
    ...(reviewRequired ? [reviews] : []),
    ...(guidanceEnabled ? [guidance] : []),
  ];
  const actionQueries = [...new Set([iscp, ...(kpCompleted ? [ta] : []),
    ...(isKp ? [kp] : []), ...trackingQueries, ...(needsIdentity ? [identity] : [])])];
  const failed = actionQueries.filter((query) => query.isError);
  const actionState = failed.some((query) => query.data === undefined) ? 'error'
    : actionQueries.some((query) => query.isPending) ? 'loading' : 'ready';
  const needsAvailability = Boolean(stage && eligibility.isSuccess && (isKp ? !kp.data?.jadwal : !period));
  const availability = useDashboardSource(stage, 'availability', ({ signal }) =>
    fetchAcademicAvailability(stage, { signal }), needsAvailability);
  const schedule = dashboardSchedule(stage, period, kp.data, undefined,
    needsAvailability ? availability.data : undefined);
  const applicationPeriodId = application?.periode_akademik?.id;
  const awaitingSupervisor = !taCompleted && actionState === 'ready' && !guidance.data &&
    awaitingSupervisorAssignment(stage, detail.data, kpReviews.data, kp.data?.data_diri);
  const disposition = useQuery({
    queryKey: ['supervisor-disposition-notice', 'MAHASISWA'],
    queryFn: ({ signal }) => fetchSupervisorDispositionNotice(signal),
    enabled: Boolean(awaitingSupervisor && applicationPeriodId),
    select: (rows) => selectDashboardDisposition(rows, stage, applicationPeriodId),
    refetchInterval: 60000,
  });
  const action = stage ? nextDashboardAction({
    stage, application, schedule, taCompleted, proposalRevision, awaitingSupervisor,
    guidance: guidanceEnabled ? guidance.data : null, progress: progress.data,
    completionStatus: guidanceProof.isError ? undefined : guidanceProof.data?.status,
    identity: needsIdentity && identity.isSuccess ? identity.data : null,
    kpDocuments: kp.data?.data_diri,
    canCreate: isKp ? kp.data?.jadwal?.is_open === true : period?.can_create === true,
    canResume: isKp ? kp.data?.jadwal?.is_open === true : period?.is_open === true,
  }) : null;
  const steps = dashboardStep({ stage, kpCompleted, iscpCompleted, taCompleted, action, schedule,
    isTrackingUnavailable: actionState !== 'ready' });
  const records = useDashboardRecords({
    lists, stage, application, detail, history, steps, stageReady: Boolean(stage), guidanceId,
    proofIds: { KP: iscp.data?.prasyarat?.pengajuan_id, ISCP: ta.data?.pengajuan_iscp_id, TA: taCompleted ? completingTaId : undefined },
  });
  const scheduleQuery = needsAvailability ? availability : eligibility;
  const scheduleState = !stage ? (actionState === 'loading' ? 'loading' : 'unavailable')
    : scheduleQuery.isLoadingError ? 'error' : scheduleQuery.isPending ? 'loading' : 'ready';
  const initialDataPending = actionState === 'loading' || scheduleState === 'loading' ||
    records.applicationsPending || records.activityPending ||
    Boolean(awaitingSupervisor && applicationPeriodId && disposition.isPending) ||
    Boolean(guidanceId && (progress.isPending || guidanceProof.isPending));

  return {
    ...records, stage, action, actionState, steps, schedule, application, proposalRevision, guidanceId,
    activeReviewAvailable: isKp
      ? kpReviews.data?.items?.some((item) => item.status_penugasan === 'AKTIF' &&
        ['LAYAK', 'TIDAK_LAYAK'].includes(item.hasil_versi_terkini))
      : finalization?.jumlah_layak_versi_terkini > 0 || proposalRevision,
    guidanceProof,
    dispositionSchedule: awaitingSupervisor ? disposition.data : null,
    scheduleState, initialDataPending,
    guidance: guidanceEnabled ? guidance.data : null, progress,
    actionRefreshFailed: failed.length > 0,
    retrying: failed.some((query) => query.isFetching),
    retryAction: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
    retrySchedule: () => scheduleQuery.refetch({ cancelRefetch: false }),
    scheduleRetrying: scheduleQuery.isFetching,
  };
}
