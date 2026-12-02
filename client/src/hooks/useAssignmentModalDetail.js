import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';

export default function useAssignmentModalDetail({ open, id, stage, settings }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const request = useRef(null);
  const [loadedDetail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const cancel = useCallback(() => {
    const pending = request.current;
    if (!pending) return;
    request.current = null;
    void queryClient.cancelQueries({ queryKey: pending.queryKey, exact: true });
  }, [queryClient]);

  const reload = useCallback(async () => {
    if (!id) return;
    cancel();
    const pending = { queryKey: settings.queryKey(id, stage) };
    request.current = pending;
    setLoading(true);
    setError('');
    if (settings.clearOnReload) setDetail(null);

    try {
      const response = await queryClient.fetchQuery({
        queryKey: pending.queryKey,
        staleTime: 0,
        queryFn: ({ signal }) => settings.fetchDetail(id, { stage, signal }),
      });
      if (request.current !== pending) return;
      const detail = settings.unwrap ? settings.unwrap(response) : response;
      if (detail?.id == null || String(detail.id) !== String(id)) {
        setError(settings.missingMessage);
        return;
      }
      setDetail(detail);
    } catch (reason) {
      if (request.current !== pending) return;
      const message = settings.errorMessage(reason, settings.errorFallback);
      setError(message);
      toast.error(message);
    } finally {
      if (request.current === pending) {
        request.current = null;
        setLoading(false);
      }
    }
  }, [id, stage, queryClient, toast, settings, cancel]);

  useEffect(() => {
    if (open && id) void reload();
    else {
      setLoading(true);
      setDetail(null);
    }
    return cancel;
  }, [open, id, reload, cancel]);

  const detail = loadedDetail?.id != null && String(loadedDetail.id) === String(id) ? loadedDetail : null;
  return { detail, setDetail, loading, error, reload };
}
