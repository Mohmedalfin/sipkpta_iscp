import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { IconCheckCircle, IconChevronDown, IconClock } from '../../common/Icons.jsx';
import { buildApplicationHistory } from '../../../utils/applicationHistory.js';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';

const PAGE_SIZE = 3;

export function ApplicationHistoryToggle({ open, panelId, onToggle }) {
  return (
    <button type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-subtle aria-expanded:border-brand/25 aria-expanded:bg-brand-soft aria-expanded:text-brand-pressed">
      <IconClock className="size-3.5" />
      Riwayat Status
      <IconChevronDown className={open ? 'size-3.5 rotate-180' : 'size-3.5'} />
    </button>
  );
}

export function ApplicationHistory({ events, assignments, examiner }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const entries = buildApplicationHistory(events, assignments, examiner);
  const hasMore = limit < entries.length;

  if (!entries.length) return <p className="text-sm text-secondary">Belum ada riwayat perubahan status.</p>;

  return (
    <>
      <ol>
        {entries.slice(0, limit).map(({ key, title, at, note, actor }) => (
          <li key={key}
            className="relative pb-3.5 pl-6 before:absolute before:-bottom-1 before:left-2 before:top-4 before:w-px before:-translate-x-1/2 before:bg-line last:pb-0 last:before:hidden">
            <IconCheckCircle className="absolute left-0 top-0.5 size-4 text-brand" />
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
              <p className="text-sm font-semibold text-ink">{title}</p>
              {at && <time dateTime={at} className="shrink-0 text-xs text-muted">{formatDateTime(at)}</time>}
            </div>
            {actor && <p className="mt-0.5 text-xs text-muted">{actor}</p>}
            {note && <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-secondary [overflow-wrap:anywhere]">{note}</p>}
          </li>
        ))}
      </ol>
      {entries.length > PAGE_SIZE && (
        <button type="button" onClick={() => setLimit(hasMore ? limit + PAGE_SIZE : PAGE_SIZE)}
          className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-brand-pressed hover:bg-brand-soft">
          {hasMore ? 'Tampilkan lebih banyak' : 'Tampilkan lebih sedikit'}
          <IconChevronDown className={hasMore ? 'size-3.5' : 'size-3.5 rotate-180'} />
        </button>
      )}
    </>
  );
}

export function FetchedApplicationHistory({ stage, pengajuanId, getHistory, errorMessage, examiner }) {
  const query = useQuery({
    queryKey: [stage.toLowerCase() + '-history', pengajuanId],
    queryFn: ({ signal }) => getHistory(pengajuanId, { signal }),
    staleTime: 30_000,
  });
  const error = query.error
    ? errorMessage?.(query.error, 'Gagal memuat riwayat status.') ?? 'Gagal memuat riwayat status.'
    : '';
  const data = query.data;

  if (query.isPending) return <p role="status" className="text-sm text-secondary">Memuat riwayat status…</p>;

  return (
    <>
      {error && <ErrorBanner title="Riwayat gagal dimuat" message={error}
        onRetry={() => query.refetch({ cancelRefetch: false })} retrying={query.isFetching} />}
      {!query.isLoadingError && <ApplicationHistory events={data?.riwayat_status}
        assignments={data?.penugasan_dosen} examiner={examiner} />}
    </>
  );
}
