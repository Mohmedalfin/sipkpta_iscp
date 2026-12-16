import { useEffect, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';

const MAX_PUBLISH = 100;

/** Teks bawaan untuk penetapan dari draf; modul lain (mis. ACC massal) dapat menimpanya lewat `messages`. */
const defaultMessages = (label) => ({
  published: (total) => `${label} ditetapkan untuk ${total} pengajuan.`,
  failed: `Penetapan ${label.toLowerCase()} gagal.`,
  nothingReady: 'Tidak ada draf siap dalam filter ini.',
  tooManyReady: `Lebih dari ${MAX_PUBLISH} draf siap. Persempit filter atau pilih maksimal ${MAX_PUBLISH} pengajuan.`,
});

export default function useAssignmentDraftSelection(filters, items, reload, {
  isReady, fetchRows, publishRows, errorMessage, needsReason, label, messages,
}) {
  const text = { ...defaultMessages(label), ...messages };
  const toast = useToast();
  const [selected, setSelected] = useState([]);
  const [confirmRows, setConfirmRows] = useState([]);
  const [reason, setReason] = useState('');
  const [selectingReady, setSelectingReady] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const publishInFlight = useRef(false);
  const readyRequest = useRef(null);
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    setSelected([]);
    setConfirmRows([]);
    setSelectingReady(false);
    return () => readyRequest.current?.abort();
  }, [filterKey]);

  function toggleRows(rows) {
    if (!rows.length) return;
    const ids = new Set(rows.map((row) => row.id));
    setSelected((previous) => {
      const selectedIds = new Set(previous.map((row) => row.id));
      const other = previous.filter((row) => !ids.has(row.id));
      return rows.every((row) => selectedIds.has(row.id)) ? other : [...other, ...rows];
    });
  }

  function draftSaved(row) {
    setSelected((previous) => {
      const other = previous.filter((entry) => entry.id !== row.id);
      return isReady(row) ? [...other, row] : other;
    });
    void reload();
  }

  function draftPublished(id) {
    setSelected((previous) => previous.filter((row) => row.id !== id));
    void reload();
  }

  async function selectAllReady() {
    readyRequest.current?.abort();
    const controller = new AbortController();
    readyRequest.current = controller;
    setSelectingReady(true);
    try {
      const result = await fetchRows(
        { ...filters, page: 1, limit: MAX_PUBLISH, draf_siap: true }, { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (result.pagination.total > MAX_PUBLISH) {
        toast.warning(text.tooManyReady);
        return;
      }
      const ready = result.items.filter(isReady);
      setSelected(ready);
      if (!ready.length) toast.warning(text.nothingReady);
    } catch (err) {
      if (!controller.signal.aborted) toast.error(errorMessage(err));
    } finally {
      if (readyRequest.current === controller && !controller.signal.aborted) setSelectingReady(false);
    }
  }

  function confirm() {
    if (selected.length > MAX_PUBLISH) {
      toast.warning(`Pilih maksimal ${MAX_PUBLISH} pengajuan dalam satu penetapan.`);
      return;
    }
    setReason('');
    setConfirmRows(selected);
  }

  const requiresReason = confirmRows.some(needsReason);

  async function publish() {
    if (publishInFlight.current || !confirmRows.length || (requiresReason && !reason.trim())) return;
    publishInFlight.current = true;
    setPublishing(true);
    try {
      const result = await publishRows(filters.tahap, confirmRows, requiresReason ? reason.trim() : null);
      toast.success(text.published(result.total));
      setSelected([]);
      setConfirmRows([]);
      void reload();
    } catch (err) {
      const failedId = err.response?.data?.error?.details?.[0]?.pengajuan_id;
      const failedRow = confirmRows.find((row) => row.id === failedId);
      const message = errorMessage(err, text.failed);
      toast.error(failedRow ? `${failedRow.mahasiswa.nama_lengkap} · ${message}` : message);
      setConfirmRows([]);
      if (failedId) setSelected((previous) => previous.filter((row) => row.id !== failedId));
      void reload();
    } finally {
      publishInFlight.current = false;
      setPublishing(false);
    }
  }

  const readyOnPage = items.filter(isReady);
  return {
    selectedIds: selected.map((row) => row.id),
    clear: () => setSelected([]),
    toggle: (id) => toggleRows(readyOnPage.filter((row) => row.id === id)),
    togglePage: () => toggleRows(readyOnPage),
    draftSaved, draftPublished, selectAllReady, selectingReady, confirm, confirmRows,
    closeConfirmation: () => setConfirmRows([]),
    reason, setReason, requiresReason, publish, publishing,
  };
}
