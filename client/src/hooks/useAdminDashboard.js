import { useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ADMIN_APPLICATION_PERIODS_KEY, listAdminApplicationPeriods, listSettings } from '../services/academicSettings.js';
import { academicSettingsKey } from '../services/academicSettingsQueries.js';
import { fetchAdminDataDiriList } from '../services/adminDataDiri.js';
import { fetchDosenList } from '../services/masterDosen.js';
import { fetchMahasiswaList } from '../services/masterMahasiswa.js';
import { fetchAdminKpApplications } from '../services/adminPengajuanKp.js';
import { adminIscpApplicationApi } from '../services/adminPengajuanIscp.js';
import { adminTaApplicationApi } from '../services/adminPengajuanTa.js';
import { ADMIN_ISCP_LIST_QUERY, ADMIN_TA_LIST_QUERY } from '../services/realtimeQueries.js';
import { adminConfigurationChecks, selectAdminDashboardPeriod, toApplicationQueue, toDirectorySummary,
  toIdentityQueue } from '../utils/adminDashboard.js';
import { formatGuidancePeriod } from '../utils/bimbinganFormat.js';
import { reviewScheduleView } from '../utils/reviewerDashboard.js';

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
  const settingsQuery = (resource, params, enabled = true) => ({
    queryKey: academicSettingsKey(resource, params),
    queryFn: ({ signal }) => listSettings(resource, params, { signal }),
    enabled,
  });
  const [curriculum, academicStages, requirements] = useQueries({ queries: [
    settingsQuery('curriculum', { limit: 100 }),
    settingsQuery('stages', { limit: 100 }),
    settingsQuery('requirements', { periode: periodId, limit: 1 }, Boolean(periodId)),
  ] });
  const [students, lecturers] = useQueries({ queries: [
    { queryKey: ['admin-dashboard-directory', 'mahasiswa'], queryFn: ({ signal }) => fetchMahasiswaList({ limit: 1 }, { signal }) },
    { queryKey: ['admin-dashboard-directory', 'dosen'], queryFn: ({ signal }) => fetchDosenList({ limit: 1 }, { signal }) },
  ] });
  const queues = stages.map(({ code }, index) =>
    toApplicationQueue(code, applications[index].data, stageQueuePath(code, periodId)));
  const personalQueue = toIdentityQueue(identity.data, IDENTITY_QUEUE_PATH);
  const relevant = [periods, identity, curriculum, academicStages, students, lecturers,
    ...(periodId ? [...applications, schedules, requirements] : [])];
  const scheduleViews = stages.map(({ code }) => ({
    code, schedule: schedules.isSuccess
      ? reviewScheduleView(schedules.data?.data?.find((item) => item.tahap_akademik?.kode_tahap === code) ?? null) : undefined,
  }));
  const scheduledStages = schedules.isSuccess
    ? scheduleViews.filter(({ schedule }) => schedule.state !== 'NONE').map(({ code }) => code) : undefined;
  const failed = relevant.filter((query) => query.isError);
  return {
    options, period, setSelection, personalQueue, queues,
    allQueues: [personalQueue, ...queues],
    scheduleViews,
    students: toDirectorySummary(students.data),
    lecturers: toDirectorySummary(lecturers.data),
    checks: adminConfigurationChecks({
      periodLabel: period ? formatGuidancePeriod(period) : '',
      curricula: curriculum.data?.data, stages: academicStages.data?.data, scheduledStages,
      requirementCount: requirements.data?.pagination?.total_items,
    }),
    pending: relevant.some((query) => query.isPending),
    refreshing: relevant.some((query) => query.isFetching),
    hasErrors: failed.length > 0,
    retry: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
    refresh: () => Promise.all(relevant.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}
