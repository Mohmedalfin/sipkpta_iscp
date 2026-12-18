import { useEffect, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import {
  bimbinganSupervisorErrorMessage,
  fetchSupervisorReadyBimbingan,
} from '../services/bimbinganPembimbing.js';
import { MAX_GUIDANCE_BULK_SESSIONS } from '../utils/bimbinganLimits.js';
import { isBimbinganInScope, toggleBimbinganSelection } from '../utils/bimbinganSelection.js';

export default function useBimbinganValidationSelection(stage, filters, scope) {
  const toast = useToast();
  const [selection, setSelection] = useState(() => new Map());
  const [selectingReady, setSelectingReady] = useState(false);
  const request = useRef(null);
  const { q, status_bimbingan, jenis_bimbingan } = filters;
  const applications = scope?.applications;

  useEffect(() => {
    setSelection(new Map());
    setSelectingReady(false);
    return () => request.current?.abort();
  }, [stage, q, status_bimbingan, jenis_bimbingan]);

  function toggle(items) {
    setSelection((previous) => toggleBimbinganSelection(previous, items));
  }

  function remove(id) {
    setSelection((previous) => {
      if (!previous.has(id)) return previous;
      const next = new Map(previous);
      next.delete(id);
      return next;
    });
  }

  async function selectReady() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setSelectingReady(true);
    try {
      const items = await fetchSupervisorReadyBimbingan({ ...filters, ...scope?.params }, {
        stage, signal: controller.signal, applications,
      });
      if (controller.signal.aborted) return;
      if (items.length > MAX_GUIDANCE_BULK_SESSIONS) {
        toast.warning(`Lebih dari ${MAX_GUIDANCE_BULK_SESSIONS} sesi siap divalidasi. Persempit filter atau pilih sesi secara manual.`);
        return;
      }
      setSelection(toggleBimbinganSelection(new Map(), items));
      if (!items.length) toast.warning('Tidak ada sesi yang siap divalidasi dalam filter ini.');
    } catch (error) {
      if (!controller.signal.aborted) toast.error(bimbinganSupervisorErrorMessage(error));
    } finally {
      if (request.current === controller && !controller.signal.aborted) {
        request.current = null;
        setSelectingReady(false);
      }
    }
  }

  return {
    sessions: [...selection.values()].filter((item) => isBimbinganInScope(item, applications)),
    selectingReady,
    selectReady,
    toggle,
    remove,
    clear: () => setSelection(new Map()),
  };
}
