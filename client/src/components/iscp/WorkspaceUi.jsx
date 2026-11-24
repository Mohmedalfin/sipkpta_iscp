import { useId, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../../context/ToastContext.jsx';
import { useFocusTrap } from '../../hooks/useFocusTrap.js';
import { apiErrorMessage } from '../../services/apiError.js';
import { iscpRead, iscpWrite } from '../../services/iscp.js';
import ErrorBanner from '../common/ErrorBanner.jsx';
import ModalHeader from '../common/ModalHeader.jsx';
import RefreshButton from '../common/RefreshButton.jsx';

export const inputClass = 'min-w-0 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
export const primaryClass = 'inline-flex items-center justify-center rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50';
export const secondaryClass = 'inline-flex items-center justify-center rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-semibold text-secondary hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50';
export const panelClass = 'rounded-2xl border border-line bg-white p-4 sm:p-5';

export function useIscpQuery(family, path, params, enabled = true) {
  return useQuery({ queryKey: [family, path, params], queryFn: ({ signal }) => iscpRead(path, params, signal), enabled });
}

export function useIscpAction(families) {
  const client = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: ({ path, data, options }) => iscpWrite(path, data, options),
    onSuccess: async () => {
      await Promise.all(families.map((family) => client.invalidateQueries({ queryKey: [family] })));
    },
  });
  const lock = useRef(false);
  async function run(path, data, options, onDone) {
    if (lock.current) return;
    lock.current = true;
    try {
      const result = await mutation.mutateAsync({ path, data, options });
      onDone?.(result);
      toast.success('Perubahan tersimpan.');
    } catch (error) {
      toast.error(apiErrorMessage(error, { fallback: 'Perubahan gagal disimpan.' }));
    } finally { lock.current = false; }
  }
  return { run, busy: mutation.isPending };
}

export function Section({ title, description, action, children }) {
  return <div className="mx-auto w-full max-w-7xl space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-secondary">{description}</p>}</div>
      {action}
    </header>
    {children}
  </div>;
}

export function QueryState({ query, children, empty = 'Belum ada data.' }) {
  if (query.isError) return <ErrorBanner title="Data gagal dimuat" message={apiErrorMessage(query.error, { fallback: 'Silakan coba kembali.' })}
    onRetry={() => query.refetch({ cancelRefetch: false })} />;
  if (query.isPending) return <div role="status" className="space-y-2 motion-safe:animate-pulse" aria-label="Memuat data">
    {[0, 1, 2].map((row) => <div key={row} className="h-10 rounded-xl border border-line bg-slate-50" />)}
  </div>;
  return query.data ? children(query.data) : <p className="py-5 text-sm text-muted">{empty}</p>;
}

export function Queue({ query, children, page, setPage, empty }) {
  return <section className="overflow-hidden rounded-2xl border border-line bg-white">
    <div className="flex justify-end border-b border-line px-4 py-2">
      <RefreshButton refreshing={query.isFetching} onRefresh={() => query.refetch({ cancelRefetch: false })} />
    </div>
    <QueryState query={query}>{({ items, pagination, feature_enabled, feature_reason }) => <>
      {feature_enabled === false ? <p className="p-5 text-sm text-secondary">{feature_reason}</p>
        : !items.length ? <p className="p-5 text-sm text-secondary">{empty ?? 'Belum ada data.'}</p>
          : <div className="divide-y divide-line">{items.map(children)}</div>}
      {pagination && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-secondary">
        <span>{pagination.total} data</span>
        <div className="flex items-center gap-2">
          <button type="button" className={secondaryClass} disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
          <span>{page} / {Math.max(1, pagination.total_pages)}</span>
          <button type="button" className={secondaryClass} disabled={page >= pagination.total_pages} onClick={() => setPage(page + 1)}>Berikutnya</button>
        </div>
      </div>}
    </>}</QueryState>
  </section>;
}

export function QueueRow({ title, meta, status, action, children }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
    <div className="min-w-0 flex-1"><p className="break-words text-sm font-bold text-ink">{title}</p>
      <p className="mt-0.5 text-xs text-secondary">{meta}</p>{children}</div>
    {status && <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-secondary">{status}</span>}
    {action}
  </div>;
}

export function Dialog({ title, onClose, busy, children }) {
  const titleId = useId();
  const ref = useRef(null);
  useFocusTrap(ref, true, () => { if (!busy) onClose(); });
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-3 sm:p-5">
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
      className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
      <ModalHeader title={title} titleId={titleId} onClose={onClose} disabled={busy} />
      <div className="space-y-4 overflow-auto p-4 sm:p-6">{children}</div>
    </div>
  </div>;
}

export function Field({ label, children }) {
  return <label className="grid gap-1 text-sm font-medium text-ink">{label}{children}</label>;
}

export function readable(code) {
  return code ? code.toLowerCase().replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase()) : 'Belum tersedia';
}
