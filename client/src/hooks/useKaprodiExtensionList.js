import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchKaprodiExtensions, kaprodiExtensionErrorMessage } from '../services/kaprodiPerpanjangan.js';
import { refreshQueries } from '../utils/refreshQueries.js';

export const KAPRODI_EXTENSION_LIST_FAMILIES = ['kaprodi-perpanjangan-list', 'kaprodi-perpanjangan-detail'];
const SEARCH_DEBOUNCE_MS = 350;
const initialFilters = { page: 1, limit: 15, status: '', topic: '', fileStatus: '', readiness: '', sort: 'baru' };

/** Antrean perpanjangan Kaprodi per tahap: pencarian ter-debounce, filter, pagination, dan ringkasan. */
export default function useKaprodiExtensionList(stage, { periode } = {}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [term, setTerm] = useState('');

  useEffect(() => {
    setSearch('');
    setTerm('');
    setFilters(initialFilters);
  }, [stage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTerm(search.trim());
      setFilters((previous) => ({ ...previous, page: 1 }));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const params = useMemo(() => {
    const clean = { stage, page: filters.page, limit: filters.limit, sort: filters.sort };
    if (periode) clean.periode = periode;
    if (term) clean.q = term;
    if (filters.status) clean.status = filters.status;
    if (filters.topic) clean.jalur = filters.topic;
    if (filters.fileStatus) clean.berkas = filters.fileStatus;
    if (filters.readiness) clean.kesiapan = filters.readiness;
    return clean;
  }, [stage, periode, term, filters]);

  const query = useQuery({
    queryKey: ['kaprodi-perpanjangan-list', params],
    queryFn: ({ signal }) => fetchKaprodiExtensions(params, { signal }),
    placeholderData: keepPreviousData,
    refetchInterval: 120000,
    refetchIntervalInBackground: false,
  });

  const change = useCallback((patch) => setFilters((previous) => ({ ...previous, page: 1, ...patch })), []);
  const reset = useCallback(() => { setSearch(''); setTerm(''); setFilters(initialFilters); }, []);
  const reload = useCallback(() => refreshQueries(queryClient, KAPRODI_EXTENSION_LIST_FAMILIES), [queryClient]);

  return {
    items: query.data?.items ?? [],
    summary: query.data?.summary ?? null,
    pagination: query.data?.pagination ?? { page: filters.page, limit: filters.limit, total: 0, total_pages: 1 },
    loading: query.isPending || query.isPlaceholderData,
    refreshing: query.isFetching,
    error: query.error ? kaprodiExtensionErrorMessage(query.error) : '',
    search, setSearch, filters, params, term,
    setPage: (page) => setFilters((previous) => ({ ...previous, page })),
    change, reset, reload,
  };
}
