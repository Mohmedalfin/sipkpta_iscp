import { useId, useRef } from 'react';
import { useFocusTrap } from '../../hooks/useFocusTrap.js';
import ModalHeader from './ModalHeader.jsx';
import { QueryState } from './QueryState.jsx';
import RefreshButton from './RefreshButton.jsx';

export const inputClass = 'min-w-0 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
export const primaryClass = 'inline-flex items-center justify-center rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50';
export const secondaryClass = 'inline-flex items-center justify-center rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-semibold text-secondary hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50';
export const panelClass = 'rounded-2xl border border-line bg-white p-4 sm:p-5';
export const dashboardPanelClass = panelClass + ' h-full min-w-0 shadow-2xs';

export function DashboardHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight text-ink">
      <Icon className="size-5 shrink-0 text-brand" aria-hidden="true" />
      {children}
    </h2>
  );
}

export function Section({ title, description, action, children, wide = false }) {
  return <div className={`mx-auto w-full max-w-7xl space-y-5${wide ? ' 2xl:max-w-screen-2xl' : ''}`}>
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-secondary">{description}</p>}</div>
      {action}
    </header>
    {children}
  </div>;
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

export function formatStatusLabel(code) {
  return code ? code.toLowerCase().replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase()) : 'Belum tersedia';
}
