import { useQueries } from '@tanstack/react-query';
import { fetchReviewerTasks } from '../services/reviewerProposal.js';
import { reviewerListKey } from '../services/reviewerQueries.js';
import { REVIEWER_DASHBOARD_STAGES, toReviewerStage } from '../utils/reviewerDashboard.js';

const params = { limit: 100 };

/** Satu bacaan daftar tugas per tahap; kunci cache dan keluarga realtime sama dengan halaman review. */
export default function useReviewerDashboard() {
  const results = useQueries({ queries: REVIEWER_DASHBOARD_STAGES.map((stage) => ({
    queryKey: [reviewerListKey(stage), params],
    queryFn: ({ signal }) => fetchReviewerTasks(params, { signal, stage }),
    refetchOnMount: 'always', refetchInterval: 30000, refetchIntervalInBackground: false,
  })) });
  const failed = results.filter((query) => query.isError);
  return {
    stages: REVIEWER_DASHBOARD_STAGES.map((code, index) => toReviewerStage(code, results[index].data)),
    pending: results.some((query) => query.isPending),
    refreshing: results.some((query) => query.isFetching),
    hasErrors: failed.length > 0,
    retry: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
    refresh: () => Promise.all(results.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}
