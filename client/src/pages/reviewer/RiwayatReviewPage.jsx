import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import AdminPagination from '../../components/admin-prodi/shared/AdminPagination.jsx';
import ContentState from '../../components/common/ContentState.jsx';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import { IconClose } from '../../components/common/Icons.jsx';
import PageTitle from '../../components/common/PageTitle.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { ListSkeleton } from '../../components/common/TableSkeletonRows.jsx';
import StudentPageState from '../../components/mahasiswa/StudentPageState.jsx';
import ReviewHistoryFilters from '../../components/reviewer/riwayat/ReviewHistoryFilters.jsx';
import ReviewHistoryList from '../../components/reviewer/riwayat/ReviewHistoryList.jsx';
import ReviewHistorySummary from '../../components/reviewer/riwayat/ReviewHistorySummary.jsx';
import { apiErrorMessage } from '../../services/apiError.js';
import { REVIEWER_HISTORY_QUERY } from '../../services/reviewerQueries.js';
import { fetchReviewHistory } from '../../services/riwayatReview.js';
import { historyParams } from '../../utils/riwayatReview.js';

const INITIAL_FILTERS = { page: 1, limit: 15, q: '', tahap: '', periode: '', hasil: '' };

export default function RiwayatReviewPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const change = (next) => {
    setOpenId(null);
    setFilters((current) => ({ ...current, page: 1, ...next }));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = search.trim();
      setFilters((current) => (current.q === q ? current : { ...current, page: 1, q }));
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const params = historyParams(filters);
  const history = useQuery({
    queryKey: [REVIEWER_HISTORY_QUERY, 'list', params],
    queryFn: ({ signal }) => fetchReviewHistory(params, { signal }),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  });
  const data = history.data;
  const filtered = Boolean(filters.q || filters.tahap || filters.periode || filters.hasil);
  const reset = () => { setSearch(''); change(INITIAL_FILTERS); };

  return (
    <div className="@container/riwayat mx-auto w-full max-w-screen-2xl space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <PageTitle>Riwayat Review</PageTitle>
          <p className="mt-1 text-sm text-secondary">Proposal yang pernah Anda nilai, lengkap dengan catatan dan revisinya.</p>
        </div>
        <RefreshButton title="Segarkan riwayat" refreshing={history.isFetching} onRefresh={() => history.refetch()} />
      </header>

      {history.isError && <ErrorBanner title="Riwayat belum dapat dimuat"
        message={apiErrorMessage(history.error, { fallback: 'Silakan coba kembali.' })}
        onRetry={() => history.refetch()} retrying={history.isFetching} />}
      {history.isPending && <ListSkeleton columns={4} />}

      {data && data.summary.pengajuan_dinilai === 0 && (
        <StudentPageState title="Riwayat Review Belum Ada"
          description="Proposal akan tercatat di sini setelah Anda menyimpan hasil review pertama.">
          <Link to="/reviewer/dashboard"
            className="mt-5 inline-flex items-center rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover">
            Ke Dashboard Reviewer
          </Link>
        </StudentPageState>
      )}

      {data && data.summary.pengajuan_dinilai > 0 && <>
        <ReviewHistorySummary summary={data.summary} />
        <section aria-label="Daftar riwayat review" className="overflow-hidden rounded-xl border border-line bg-white">
          <ReviewHistoryFilters filters={filters} periods={data.periode} search={search}
            onSearchChange={setSearch} onChange={change} />
          {data.items.length ? (
            <ReviewHistoryList items={data.items} openId={openId} onToggle={setOpenId} />
          ) : (
            <div className="px-4 py-14">
              <ContentState title="Tidak ada riwayat yang sesuai"
                description="Ubah kata kunci pencarian atau filter yang diterapkan."
                onAction={filtered ? reset : undefined} actionLabel="Reset filter"
                actionIcon={<IconClose className="size-3" />} />
            </div>
          )}
          {data.pagination.total > 0 && (
            <div className="border-t border-line px-5 py-2">
              <AdminPagination pagination={data.pagination} unit="pengajuan" loading={history.isFetching}
                onPageChange={(page) => change({ page })} />
            </div>
          )}
        </section>
      </>}
    </div>
  );
}
