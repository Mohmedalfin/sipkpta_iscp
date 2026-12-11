import { useQueries, useQuery } from '@tanstack/react-query';
import { useNotificationPage } from './useNotifications.js';
import { getKpApplicationDetail, listAllOwnKpApplications } from '../services/pengajuanKp.js';
import { iscpApplicationApi } from '../services/pengajuanIscp.js';
import { taApplicationApi } from '../services/pengajuanTa.js';
import { STUDENT_DASHBOARD_QUERY } from '../services/realtimeQueries.js';
import { applicationRow, recentDashboardActivity, STUDENT_STAGES } from '../utils/studentDashboard.js';

export const regularDashboardApis = { ISCP: iscpApplicationApi, TA: taApplicationApi };

export function useDashboardApplicationLists() {
  const queries = useQueries({ queries: STUDENT_STAGES.map((stage) => ({
    queryKey: [STUDENT_DASHBOARD_QUERY, stage, 'applications'],
    queryFn: ({ signal }) => stage === 'KP'
      ? listAllOwnKpApplications({ signal })
      : regularDashboardApis[stage].list({}, { signal }),
  })) });
  return Object.fromEntries(STUDENT_STAGES.map((stage, index) => [stage, queries[index]]));
}

export function useDashboardRecords({ lists, stage, application, detail, history, proofIds, steps, stageReady, guidanceId }) {
  const notifications = useNotificationPage(1);
  const rows = STUDENT_STAGES.map((code, index) => {
    const list = lists[code];
    const proofId = proofIds[code];
    const active = stage === code ? application : undefined;
    const records = list.data ?? [];
    const relevantId = proofId ?? (stage === code ? guidanceId : undefined);
    const record = relevantId ? records.find((item) => item.id === relevantId) ??
      (active?.id === relevantId ? active : undefined) : active ?? records[0];
    return applicationRow(code, record, steps[index], {
      loading: list.isPending && !record,
      unavailable: !record && (list.isError || Boolean(relevantId) || !stageReady),
      current: Boolean(active && record?.id === active.id),
    });
  });
  const histories = [{
    stage, items: stage === 'KP' ? detail.data?.riwayat_status : history.data?.riwayat_status,
  }];

  // No extra detail reads for historic records. The list exposes the real submission timestamp.
  const activities = recentDashboardActivity(histories, notifications.data?.items, rows);
  const historyExpected = Boolean(application && application.status_pengajuan !== 'DRAFT');
  const activityHistory = stage === 'KP' ? detail : history;
  const activityPending = notifications.isPending || historyExpected && activityHistory.isLoading;
  const failed = [notifications, ...(historyExpected ? [activityHistory] : [])].filter((query) => query.isError);
  return {
    rows,
    applicationsPending: STUDENT_STAGES.some((code) => lists[code].isPending),
    failedLists: STUDENT_STAGES.map((code) => lists[code]).filter((query) => query.isError),
    activities, activityPending, activityFailed: failed.length > 0,
    retryActivity: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}

export function useDashboardApplicationDetail(stage, id, enabled) {
  return useQuery({
    queryKey: [stage === 'KP' ? 'kp-detail' : stage === 'TA' ? 'ta-student-detail' : 'iscp-student-detail', id],
    queryFn: ({ signal }) => stage === 'KP'
      ? getKpApplicationDetail(id, { signal }) : regularDashboardApis[stage].getDetail(id, { signal }),
    enabled: Boolean(id) && enabled,
  });
}
