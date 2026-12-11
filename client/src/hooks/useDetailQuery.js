import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import { detailErrorMessage, detailStaleTime } from '../utils/detailQuery.js';

/**
 * Detail data for a modal, served from the shared query cache.
 *
 * A record opened before shows at once and refreshes in the background, so reopening it does not
 * wait for the network. `placeholder` (such as the list row) fills the view before the first
 * response. `live` marks reads that realtime events keep fresh, which may stay cached longer.
 *
 * @param {{ queryKey: unknown[], queryFn: Function }} options Query options from the domain service.
 */
export default function useDetailQuery(options, {
  enabled = true,
  live = false,
  placeholder,
  errorMessage,
  notifyError = false,
} = {}) {
  const toast = useToast();
  const client = useQueryClient();
  const query = useQuery({
    ...options,
    enabled,
    placeholderData: placeholder ?? undefined,
    staleTime: detailStaleTime(live),
  });
  const error = query.isError ? detailErrorMessage(query.error, errorMessage) : '';

  useEffect(() => {
    if (notifyError && query.isError && !query.isFetching) toast.error(detailErrorMessage(query.error, errorMessage));
    // Notify once per failed read, not on every render that still shows the error.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.errorUpdateCount]);

  return {
    data: query.data,
    loading: query.isPending,
    placeholder: query.isPlaceholderData,
    refreshing: query.isFetching,
    error,
    refetch: () => query.refetch({ cancelRefetch: false }),
    /** Store a fresh copy returned by an action, without another request. */
    replace: (data) => client.setQueryData(options.queryKey, data),
  };
}

/** Warm the cache for a record the user is about to open (hover, focus, or the next item in a queue). */
export function usePrefetchDetail() {
  const client = useQueryClient();
  return useCallback((options, { live = false } = {}) => {
    if (!options) return;
    void client.prefetchQuery({ ...options, staleTime: detailStaleTime(live) });
  }, [client]);
}

/** While a queue modal is open, warm the records just before and after the current one. */
export function usePrefetchQueueNeighbors({ ids, index, toOptions, enabled = true, live = false }) {
  const prefetch = usePrefetchDetail();
  const previous = ids[index - 1];
  const next = ids[index + 1];
  useEffect(() => {
    if (!enabled) return;
    for (const id of [previous, next]) if (id != null) prefetch(toOptions(id), { live });
    // `toOptions` is a pure factory; the neighbour ids decide what to warm.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, previous, next, live, prefetch]);
}
