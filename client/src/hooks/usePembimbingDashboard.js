import { useQueries } from '@tanstack/react-query';
import { fetchSupervisorBimbinganSummary, fetchSupervisorStudents } from '../services/bimbinganPembimbing.js';
import { fetchSupervisorCompletionList } from '../services/penyelesaianPembimbing.js';
import { BIMBINGAN_SUPERVISOR_QUERY, SUPERVISOR_COMPLETION_QUERY } from '../services/realtimeQueries.js';
import { PEMBIMBING_DASHBOARD_STAGES, toGuidanceStage } from '../utils/pembimbingDashboard.js';

const PAGE_LIMIT = 100;
const params = { page: 1, limit: PAGE_LIMIT };

/** Tiga bacaan per tahap memakai kunci cache yang sama dengan halaman bimbingan, sehingga ikut diperbarui realtime. */
const sources = [
  { name: 'guidance', family: BIMBINGAN_SUPERVISOR_QUERY.summary, key: () => [], fetch: (stage, signal) => fetchSupervisorBimbinganSummary({ stage, signal }) },
  { name: 'completion', family: SUPERVISOR_COMPLETION_QUERY.list, key: () => [params], fetch: (stage, signal) => fetchSupervisorCompletionList(stage, params, signal) },
  { name: 'roster', family: BIMBINGAN_SUPERVISOR_QUERY.roster, key: () => [params], fetch: (stage, signal) => fetchSupervisorStudents(stage, params, signal) },
];
const requests = PEMBIMBING_DASHBOARD_STAGES.flatMap((stage) => sources.map((source) => ({ stage, source })));

export default function usePembimbingDashboard() {
  const results = useQueries({ queries: requests.map(({ stage, source }) => ({
    queryKey: [source.family, stage, ...source.key()],
    queryFn: ({ signal }) => source.fetch(stage, signal),
    refetchOnMount: 'always',
  })) });
  const stages = PEMBIMBING_DASHBOARD_STAGES.map((code) => {
    const data = {};
    requests.forEach(({ stage, source }, index) => { if (stage === code) data[source.name] = results[index].data; });
    return toGuidanceStage(code, data);
  });
  const failed = results.filter((query) => query.isError);
  return {
    stages,
    pending: results.some((query) => query.isPending),
    refreshing: results.some((query) => query.isFetching),
    hasErrors: failed.length > 0,
    retry: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
    refresh: () => Promise.all(results.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}
