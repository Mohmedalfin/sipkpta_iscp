import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext.jsx';
import { apiErrorMessage } from '../services/apiError.js';
import { approveSupervisorCompletion } from '../services/penyelesaianPembimbing.js';
import { SUPERVISOR_COMPLETION_QUERY as keys } from '../services/realtimeQueries.js';

export default function useSupervisorCompletionApproval(stage) {
  const client = useQueryClient();
  const toast = useToast();
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: (input) => approveSupervisorCompletion(stage, input),
    onSettled: async (data, error, { applicationIds }) => {
      if (error && ![404, 409, 422].includes(error.response?.status)) return;
      await client.invalidateQueries({
        predicate: ({ queryKey: [family, queryStage, id] }) => queryStage === stage &&
          (family === keys.list || family === keys.detail && applicationIds.includes(id)),
      }, { cancelRefetch: false });
    },
  });

  async function confirm(input, onSuccess) {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await mutation.mutateAsync(input);
      toast.success('ACC penyelesaian tersimpan.');
      onSuccess?.();
    } catch (error) {
      toast.error(apiErrorMessage(error, { fallback: 'ACC penyelesaian gagal disimpan.' }));
    } finally {
      inFlight.current = false;
    }
  }

  return { busy: mutation.isPending, confirm };
}
