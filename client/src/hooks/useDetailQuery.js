import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import { detailCacheOptions } from '../services/realtimeQueries.js';
import { detailErrorMessage } from '../utils/detailQuery.js';

/**
 * Detail data for a modal, served from the shared query cache.
 *
 * A record opened before shows at once and refreshes in the background, so reopening it does not
 * wait for the network. `placeholder` (such as the list row) fills the view before the first
 * response. Reads in a realtime family stay cached longer, because events refresh them.
 *
 * @param {{ queryKey: unknown[], queryFn: Function }} options Query options from the domain service.
 * @param {object} [settings]
 * @param {boolean} [settings.enabled] Read only while true, such as while the modal is open.
 * @param {(error: unknown) => string} settings.errorMessage Domain message for a failed read.
 * @param {boolean} [settings.notifyError] Show a toast for each failed read.
 */
export default function useDetailQuery(options, {
  enabled = true,
  placeholder,
  errorMessage,
  notifyError = true,
} = {}) {
  const toast = useToast();
  const client = useQueryClient();
  const query = useQuery({
    ...options,
    ...detailCacheOptions(options.queryKey),
    enabled,
    placeholderData: placeholder ?? undefined,
  });
  const error = query.isError ? detailErrorMessage(query.error, errorMessage) : '';

  useEffect(() => {
    if (notifyError && error) toast.error(error);
    // Notify once per failed read, not on every render that still shows the error.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.errorUpdateCount]);

  return {
    data: query.data ?? null,
    loading: query.isPending,
    placeholder: query.isPlaceholderData,
    error,
    refetch: () => query.refetch({ cancelRefetch: false }),
    /** Store a fresh copy returned by an action, without another request. */
    replace: (data) => client.setQueryData(options.queryKey, data),
  };
}

/**
 * Warm the cache for records the user is about to open. Returns `prefetch(id)` for the control
 * that opens a record (see `prefetchOnIntent`). While a queue modal is open (`enabled`), the
 * records before and after `items[index]` are warmed as well, so Previous/Next feel instant.
 *
 * @param {(id: number|string) => { queryKey: unknown[], queryFn: Function }} toOptions Query options for a record.
 */
export function useDetailPrefetch(toOptions, { items = [], index = -1, enabled = false } = {}) {
  const client = useQueryClient();
  const toOptionsRef = useRef(toOptions);
  toOptionsRef.current = toOptions;

  const prefetch = useCallback((id) => {
    if (id == null) return;
    const options = toOptionsRef.current(id);
    void client.prefetchQuery({ ...options, ...detailCacheOptions(options.queryKey) });
  }, [client]);

  const queued = index >= 0;
  const previous = queued ? items[index - 1]?.id : undefined;
  const next = queued ? items[index + 1]?.id : undefined;
  useEffect(() => {
    if (!enabled) return;
    prefetch(previous);
    prefetch(next);
  }, [enabled, previous, next, prefetch]);

  return prefetch;
}
