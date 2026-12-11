import { useAcademicStage } from '../context/AcademicStageContext.jsx';
import { refreshQueries } from '../utils/refreshQueries.js';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchReviewerTasks } from '../services/reviewerProposal.js';
import { reviewerListKey } from '../services/reviewerQueries.js';
import useReviewerErrorMessage from './useReviewerErrorMessage.js';

export default function useReviewerQueue() {
  const stage = useAcademicStage();
  const listKey = reviewerListKey(stage);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ page: 1, limit: 15, q: '', status_review: '' });
  const client = useQueryClient();
  const params = { ...query };
  if (!params.status_review) delete params.status_review;
  const result = useQuery({ queryKey: [listKey, params],
    queryFn: ({ signal }) => fetchReviewerTasks(params, { signal, stage }),
    refetchInterval: 30000, refetchIntervalInBackground: false });
  const legacySummary = useQuery({
    queryKey: [listKey, { limit: 100 }],
    queryFn: ({ signal }) => fetchReviewerTasks({ limit: 100 }, { signal, stage }),
    enabled: stage === 'KP' && Boolean(result.data && !result.data.summary),
    refetchInterval: 30000, refetchIntervalInBackground: false,
  });
  useEffect(() => {
    const timer = setTimeout(() => setQuery((old) => ({ ...old, page: 1, q: search.trim() })), 350);
    return () => clearTimeout(timer);
  }, [search]);
  const error = useReviewerErrorMessage(result.error);
  const aggregation = result.data?.summary ?? legacySummary.data?.summary ?? (legacySummary.data?.items ?? [])
    .reduce((counts, { review_saya }) => {
      counts[review_saya] = (counts[review_saya] ?? 0) + 1;
      return counts;
    }, {});
  const { BELUM_DIREVIEW: belumDireview = 0, LAYAK: layak = 0, TIDAK_LAYAK: tidakLayak = 0 } = aggregation;
  const total = belumDireview + layak + tidakLayak;
  const counts = { belumDireview, layak, tidakLayak,
    total: result.data?.summary ? total : legacySummary.data?.pagination?.total ?? total };
  return { items: [], pagination: {}, ...result.data, counts, loading: result.isPending,
    refreshing: result.isFetching || legacySummary.isFetching, error, search, setSearch, query,
    setPage: (page) => setQuery((old) => ({ ...old, page })),
    setStatus: (status_review) => setQuery((old) => ({ ...old, page: 1, status_review })),
    reload: () => refreshQueries(client, [listKey]) };
}
