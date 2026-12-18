import { useEffect, useRef, useState } from 'react';
import { useAcademicStage } from '../context/AcademicStageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { fetchReviewerTasks, reviewerError } from '../services/reviewerProposal.js';

export default function useReviewerQueueControls(list) {
  const stage = useAcademicStage();
  const toast = useToast();
  const [selection, setSelection] = useState(() => new Map());
  const [selectingReady, setSelectingReady] = useState(false);
  const readyRequest = useRef(null);
  const [workspace, setWorkspace] = useState(null);
  const selected = [...selection.values()];
  const workspaceIndex = list.items.findIndex((item) => item.pengajuan_id === workspace);
  const activeQuickFilter = list.query.status_review || 'ALL';

  useEffect(() => {
    readyRequest.current?.abort();
    setSelection(new Map());
    setSelectingReady(false);
    return () => readyRequest.current?.abort();
  }, [stage, list.query.q, list.query.status_review]);

  function clearSelection() {
    readyRequest.current?.abort();
    setSelectingReady(false);
    setSelection(new Map());
  }

  function select(id) {
    const item = list.items.find((row) => row.pengajuan_id === id);
    if (!item) return;
    setSelection((old) => {
      const next = new Map(old);
      if (next.has(id)) next.delete(id);
      else next.set(id, item);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelection((old) => {
      const next = new Map(old);
      const allSelected = list.items.every((item) => next.has(item.pengajuan_id));
      for (const item of list.items) {
        if (allSelected) next.delete(item.pengajuan_id);
        else next.set(item.pengajuan_id, item);
      }
      return next;
    });
  }

  async function selectReady() {
    if (list.query.status_review && list.query.status_review !== 'BELUM_DIREVIEW') {
      setSelection(new Map());
      toast.warning('Tidak ada proposal yang siap dinilai dalam filter ini.');
      return;
    }
    readyRequest.current?.abort();
    const controller = new AbortController();
    readyRequest.current = controller;
    setSelectingReady(true);
    try {
      const ready = [];
      let page = 1;
      let pages;
      do {
        const result = await fetchReviewerTasks({
          ...list.query, page, limit: 100, status_review: 'BELUM_DIREVIEW',
        }, { signal: controller.signal, stage });
        if (controller.signal.aborted) return;
        ready.push(...result.items.filter((item) => item.eligible_layak_bulk));
        pages = result.pagination.total_pages;
        page += 1;
      } while (page <= pages && ready.length <= 50);
      if (ready.length > 50) {
        toast.warning('Lebih dari 50 proposal siap dinilai. Persempit pencarian atau pilih secara manual.');
        return;
      }
      setSelection(new Map(ready.map((item) => [item.pengajuan_id, item])));
      if (!ready.length) toast.warning('Tidak ada proposal yang siap dinilai dalam filter ini.');
    } catch (error) {
      if (!controller.signal.aborted) toast.error(await reviewerError(error));
    } finally {
      if (readyRequest.current === controller) {
        readyRequest.current = null;
        setSelectingReady(false);
      }
    }
  }

  function selectQuickFilter(filter) {
    clearSelection();
    list.setStatus(filter === 'ALL' || filter === activeQuickFilter ? '' : filter);
  }

  function resetFilters() {
    clearSelection();
    list.setSearch('');
    list.setStatus('');
  }

  function stepWorkspace(offset) {
    if (workspaceIndex < 0) return;
    const next = list.items[workspaceIndex + offset];
    if (next) setWorkspace(next.pengajuan_id);
  }

  return {
    selection: [...selection.keys()], selected, clearSelection, select, toggleSelectAll,
    selectReady, selectingReady, selectQuickFilter, resetFilters, activeQuickFilter,
    workspace, setWorkspace, workspaceItem: list.items[workspaceIndex],
    queueIndex: workspaceIndex + 1, queueTotal: list.items.length, stepWorkspace,
  };
}
