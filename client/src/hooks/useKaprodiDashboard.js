import { useQueries, useQuery } from '@tanstack/react-query';
import { fetchKaprodiExtensions } from '../services/kaprodiPerpanjangan.js';
import { fetchDispositionSchedules, fetchKaprodiFinalisasiKpList, fetchSupervisorQuotas } from '../services/kaprodiFinalisasiKp.js';
import { fetchKaprodiKpApplications, fetchReviewerWorkload, fetchReviewSchedules } from '../services/kaprodiReviewerKp.js';
import { fetchAllPages } from '../utils/fetchAllPages.js';
import { KAPRODI_DASHBOARD_STAGES, runningPeriodSchedule, toKaprodiStage, toReviewerLoad,
  toSupervisorQuota } from '../utils/kaprodiDashboard.js';
import useRunningPeriod from './useRunningPeriod.js';

const REFRESH_MS = 120000;
const polling = { refetchInterval: REFRESH_MS, refetchIntervalInBackground: false };
const summaryParams = (tahap) => ({ page: 1, limit: 1, tahap });
/** Jumlah baris per panel kapasitas; dibuat sama agar tiga panel sejajar memiliki tinggi seimbang. */
export const KAPRODI_PANEL_ROWS = Object.freeze({ reviewer: 4, quota: 3 });

/** Sumber per tahap; kunci cache memakai keluarga yang sama dengan halaman Kaprodi agar ikut diperbarui realtime. */
const stageSources = [
  { name: 'reviewer', key: (stage) => ['kaprodi-kp-list', summaryParams(stage)],
    fetch: (stage, signal) => fetchKaprodiKpApplications(summaryParams(stage), { signal }) },
  { name: 'supervisor', key: (stage) => ['kaprodi-finalisasi-kp-summary', stage],
    fetch: (stage, signal) => fetchKaprodiFinalisasiKpList(summaryParams(stage), { signal }) },
  { name: 'extension', key: (stage) => ['kaprodi-perpanjangan-list', { stage, page: 1, limit: 1 }],
    fetch: (stage, signal) => fetchKaprodiExtensions({ stage, page: 1, limit: 1 }, { signal }) },
  { name: 'reviewSchedule', key: (stage) => ['kaprodi-review-schedules', stage], fetch: (stage, signal) => fetchReviewSchedules(stage, signal) },
  { name: 'dispositionSchedule', key: (stage) => ['kaprodi-disposition-schedules', stage],
    fetch: (stage, signal) => fetchDispositionSchedules(stage, signal) },
];
const requests = KAPRODI_DASHBOARD_STAGES.flatMap((stage) => stageSources.map((source) => ({ stage, source })));

export default function useKaprodiDashboard() {
  const running = useRunningPeriod();
  const periodId = running.data?.id;
  const stageResults = useQueries({ queries: requests.map(({ stage, source }) => ({
    queryKey: source.key(stage), queryFn: ({ signal }) => source.fetch(stage, signal), refetchOnMount: 'always',
    ...(source.name.endsWith('Schedule') ? {} : polling),
  })) });
  const capacity = useQueries({ queries: [
    { queryKey: ['kaprodi-reviewer-workload', periodId, 'GABUNGAN', { all: true }],
      queryFn: ({ signal }) => fetchAllPages((page, abort) => fetchReviewerWorkload(periodId, { cakupan: 'GABUNGAN', q: '', page }, abort), signal) },
    { queryKey: ['kaprodi-lecturer-quotas', 'bimbingan', periodId, 'GABUNGAN', { all: true }],
      queryFn: ({ signal }) => fetchAllPages((page, abort) => fetchSupervisorQuotas(periodId, { cakupan: 'GABUNGAN', q: '', page }, abort), signal) },
  ].map((query) => ({ ...query, enabled: periodId != null, refetchOnMount: 'always', ...polling })) });
  const [workload, quotas] = capacity;
  // Kueri kapasitas baru aktif setelah periode berjalan diketahui; menyegarkan kueri nonaktif akan memanggil API tanpa periode.
  const active = periodId == null ? [running, ...stageResults] : [running, ...stageResults, ...capacity];
  const stages = KAPRODI_DASHBOARD_STAGES.map((code) => {
    const data = {};
    requests.forEach(({ stage, source }, index) => { if (stage === code) data[source.name] = stageResults[index].data; });
    return toKaprodiStage(code, { ...data,
      reviewSchedule: runningPeriodSchedule(data.reviewSchedule, periodId),
      dispositionSchedule: runningPeriodSchedule(data.dispositionSchedule, periodId) });
  });
  const failed = active.filter((query) => query.isError);
  return {
    period: running.data, periodReady: running.isSuccess, stages,
    reviewerLoad: toReviewerLoad(workload.data, KAPRODI_PANEL_ROWS.reviewer),
    quota: toSupervisorQuota(quotas.data, KAPRODI_PANEL_ROWS.quota),
    pending: [running, ...stageResults].some((query) => query.isPending),
    capacityPending: periodId != null && capacity.some((query) => query.isPending),
    refreshing: active.some((query) => query.isFetching),
    hasErrors: failed.length > 0,
    retry: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
    refresh: () => Promise.all(active.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}
