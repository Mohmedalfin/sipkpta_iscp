import { useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ADMIN_APPLICATION_PERIODS_KEY, listAdminApplicationPeriods, listSettings } from '../services/academicSettings.js';
import { fetchAdminDataDiriList } from '../services/adminDataDiri.js';
import { fetchAdminKpApplications } from '../services/adminPengajuanKp.js';
import { adminIscpApplicationApi } from '../services/adminPengajuanIscp.js';
import { adminTaApplicationApi } from '../services/adminPengajuanTa.js';
import { ADMIN_ISCP_LIST_QUERY, ADMIN_TA_LIST_QUERY } from '../services/realtimeQueries.js';
import { selectAdminDashboardPeriod, toApplicationQueue, toIdentityQueue } from '../utils/adminDashboard.js';

const IDENTITY_QUEUE_PATH = '/admin-prodi/verifikasi-data-diri';
const stages = [
  { code: 'KP', family: 'admin-kp-list', fetch: fetchAdminKpApplications },
  { code: 'ISCP', family: ADMIN_ISCP_LIST_QUERY, fetch: adminIscpApplicationApi.list },
  { code: 'TA', family: ADMIN_TA_LIST_QUERY, fetch: adminTaApplicationApi.list },
];

const stageQueuePath = (code, periodId) =>
  `/admin-prodi/verifikasi-pengajuan-${code.toLowerCase()}` + (periodId ? `?periode=${periodId}` : '');

export default function useAdminDashboard() {
  const [selection, setSelection] = useState('');
  const periods = useQuery({ queryKey: ADMIN_APPLICATION_PERIODS_KEY, queryFn: listAdminApplicationPeriods });
  const options = periods.data ?? [];
  const period = selectAdminDashboardPeriod(options, selection);
  const periodId = period?.id;
  const identity = useQuery({
    queryKey: ['admin-dashboard-identity'],
    queryFn: ({ signal }) => fetchAdminDataDiriList({ limit: 1 }, { signal }),
    refetchOnMount: 'always',
  });
  const filters = { periode: periodId, limit: 1, ringkasan: 'periode' };
  const applications = useQueries({ queries: stages.map((stage) => ({
    queryKey: [stage.family, filters],
    queryFn: ({ signal }) => stage.fetch(filters, { signal }),
    enabled: Boolean(periodId),
    refetchOnMount: 'always',
  })) });
  const schedules = useQuery({
    queryKey: ['admin-dashboard-schedules', periodId],
    queryFn: ({ signal }) => listSettings('schedules', { periode: periodId, jenis_proses: 'PENGAJUAN_REGULER', limit: 20 }, { signal }),
    enabled: Boolean(periodId),
  });
  const queues = stages.map(({ code }, index) =>
    toApplicationQueue(code, applications[index].data, stageQueuePath(code, periodId)));
  const personalQueue = toIdentityQueue(identity.data, IDENTITY_QUEUE_PATH);
  const relevant = [periods, identity, ...(periodId ? [...applications, schedules] : [])];
  const failed = relevant.filter((query) => query.isError);
  return {
    options, period, setSelection, personalQueue, queues,
    allQueues: [personalQueue, ...queues],
    schedules: stages.map(({ code }) => ({
      code, data: schedules.data?.data?.find((schedule) => schedule.tahap_akademik?.kode_tahap === code),
    })),
    scheduleReady: schedules.isSuccess,
    pending: relevant.some((query) => query.isPending),
    refreshing: relevant.some((query) => query.isFetching),
    hasErrors: failed.length > 0,
    retry: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
    refresh: () => Promise.all(relevant.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}
