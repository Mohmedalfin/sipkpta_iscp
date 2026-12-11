import { refreshQueries } from '../utils/refreshQueries.js';
import { useCallback } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAdminKpApplications } from '../services/adminPengajuanKp.js';
import { fetchKaprodiKpApplications } from '../services/kaprodiReviewerKp.js';

export default function useKpQueue(kind, params) {
  const client = useQueryClient();
  const fetchList = kind === 'admin' ? fetchAdminKpApplications : fetchKaprodiKpApplications;
  const family = `${kind}-kp-list`;
  const tahap = params?.tahap;
  const periode = params?.periode;
  const summaryParams = tahap ? { page: 1, limit: 1, tahap } :
    kind === 'admin' && periode ? { page: 1, limit: 1, periode, ringkasan: 'periode' } : { page: 1, limit: 100 };
  const query = useQuery({ queryKey: [family, params],
    queryFn: ({ signal }) => fetchList(params, { signal }),
    placeholderData: (previous, query) => query?.queryKey[1]?.tahap === tahap &&
      query?.queryKey[1]?.periode === periode ? keepPreviousData(previous) : undefined,
    refetchInterval: tahap ? false : 120000, refetchIntervalInBackground: false });
  const summary = useQuery({ queryKey: [family, summaryParams],
    queryFn: ({ signal }) => fetchList(summaryParams, { signal }),
    refetchInterval: tahap ? false : 120000, refetchIntervalInBackground: false });
  const reload = useCallback(() => refreshQueries(client, [family]), [client, family]);
  return { ...query, refreshing: query.isFetching || summary.isFetching, summary: summary.data, reload };
}
