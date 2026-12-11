import { useState } from 'react';

export default function useReviewerQueueControls(list) {
  const [selection, setSelection] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  const selected = list.items.filter((item) => selection.includes(item.pengajuan_id));
  const workspaceIndex = list.items.findIndex((item) => item.pengajuan_id === workspace);
  const activeQuickFilter = list.query.status_review || 'ALL';

  function clearSelection() {
    setSelection([]);
  }

  function select(id) {
    setSelection((old) => old.includes(id) ? old.filter((value) => value !== id) : [...old, id]);
  }

  function toggleSelectAll() {
    const ids = new Set(list.items.map((item) => item.pengajuan_id));
    setSelection((old) => [...ids].every((id) => old.includes(id))
      ? old.filter((id) => !ids.has(id)) : [...new Set([...old, ...ids])]);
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
    selection, selected, clearSelection, select, toggleSelectAll, selectQuickFilter, resetFilters, activeQuickFilter,
    workspace, setWorkspace, workspaceItem: list.items[workspaceIndex],
    queueIndex: workspaceIndex + 1, queueTotal: list.items.length, stepWorkspace,
  };
}
