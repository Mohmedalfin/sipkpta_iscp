import { apiErrorMessage } from '../../services/apiError.js';
import ErrorBanner from './ErrorBanner.jsx';

export function QueryState({ query, children, empty = 'Belum ada data.' }) {
  if (query.isError) return <ErrorBanner title="Data gagal dimuat" message={apiErrorMessage(query.error, { fallback: 'Silakan coba kembali.' })}
    onRetry={() => query.refetch({ cancelRefetch: false })} />;
  if (query.isPending) return <div role="status" className="space-y-2 motion-safe:animate-pulse" aria-label="Memuat data">
    {[0, 1, 2].map((row) => <div key={row} className="h-10 rounded-xl border border-line bg-slate-50" />)}
  </div>;
  return query.data ? children(query.data) : <p className="py-5 text-sm text-muted">{empty}</p>;
}
