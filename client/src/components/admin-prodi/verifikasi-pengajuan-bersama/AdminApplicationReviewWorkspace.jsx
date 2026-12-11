import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ADMIN_APPLICATION_PERIODS_KEY, listAdminApplicationPeriods } from '../../../services/academicSettings.js';
import { readAdminQueuePeriod } from '../../../utils/adminDashboard.js';
import {
  ApplicationReviewSummaryCards,
  ApplicationReviewTable,
  ApplicationReviewToolbar,
  ApplicationReviewWorkspaceModal,
} from './index.js';
import { refreshQueries } from '../../../utils/refreshQueries.js';
import useAdminBulkApproval from '../../../hooks/useAdminBulkApproval.js';
import { usePrefetchDetail } from '../../../hooks/useDetailQuery.js';
import ApplicationBulkApproval from './ApplicationBulkApproval.jsx';

const PAGE_SIZE = 15;
const EMPTY_COUNTS = { perluDiperiksa: 0, perluPerbaikan: 0, siapPutusan: 0, sudahAcc: 0 };

/**
 * Halaman Verifikasi Pengajuan ISCP - Admin Program Studi
 * Menyediakan antrean pemeriksaan berkas, data akademik, dan persetujuan (ACC Administratif) ISCP
 */
export default function AdminApplicationReviewWorkspace({ stage, prerequisiteStage, description, api: applicationApi, listQueryKey }) {
  const queryClient = useQueryClient();
  const prefetchDetail = usePrefetchDetail();
  const [params] = useSearchParams();

  const [page, setPage] = useState(1);

  // Filter States
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [statusPengajuan, setStatusPengajuan] = useState('');
  const [statusBerkas, setStatusBerkas] = useState('');
  const [statusNilai, setStatusNilai] = useState('');
  const [jalur, setJalur] = useState('');
  const [periode, setPeriode] = useState(() => readAdminQueuePeriod(params));
  const [activeQuickFilter, setActiveQuickFilter] = useState('ALL');

  // Workspace Modal State
  const [selectedPengajuanId, setSelectedPengajuanId] = useState(null);

  // Debounce search input
  const searchTimeoutRef = useRef(null);
  const handleSearchChange = (val) => {
    setSearch(val);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setActiveSearch(val);
      setPage(1);
    }, 400);
  };

  useEffect(() => () => clearTimeout(searchTimeoutRef.current), []);

  // Memuat daftar periode akademik master untuk opsi filter
  const periodsQuery = useQuery({
    queryKey: ADMIN_APPLICATION_PERIODS_KEY,
    queryFn: listAdminApplicationPeriods,
    staleTime: 5 * 60 * 1000,
  });

  // Antrean Pengajuan ISCP dengan Filter & Pagination
  const queryParams = {
    page,
    limit: PAGE_SIZE,
    search: activeSearch,
    status_pengajuan: statusPengajuan,
    status_berkas: statusBerkas,
    status_nilai: statusNilai,
    jalur,
    periode,
    antrean: ['DIAJUKAN', 'BELUM_OK', 'SIAP_ACC', 'ACC'].includes(activeQuickFilter) ? activeQuickFilter : '',
  };

  const listQuery = useQuery({
    queryKey: [listQueryKey, queryParams],
    queryFn: ({ signal }) => applicationApi.list(queryParams, { signal }),
  });

  const reloadData = () => refreshQueries(queryClient, [listQueryKey]);
  const items = listQuery.data?.items || [];
  const counts = listQuery.data?.summary ?? EMPTY_COUNTS;
  const pagination = listQuery.data?.pagination ?? { page, limit: PAGE_SIZE, total: 0, total_pages: 1 };
  const loading = listQuery.isPending || listQuery.isPlaceholderData;
  const error = listQuery.error ? applicationApi.errorMessage(listQuery.error) : '';
  const approval = useAdminBulkApproval({ stage, items, scopeKey: JSON.stringify(queryParams),
    reload: reloadData, approveSelected: applicationApi.approveSelected, errorMessage: applicationApi.errorMessage });

  const handleSelectQuickFilter = (filterId) => {
    setActiveQuickFilter(filterId);
    setStatusPengajuan('');
    setStatusBerkas('');
    setStatusNilai('');
    setPage(1);
  };

  // Reset semua filter
  const handleResetFilters = () => {
    clearTimeout(searchTimeoutRef.current);
    setSearch('');
    setActiveSearch('');
    setStatusPengajuan('');
    setStatusBerkas('');
    setStatusNilai('');
    setJalur('');
    setPeriode('');
    setActiveQuickFilter('ALL');
    setPage(1);
  };

  // Buka Modal Workspace
  const handleOpenWorkspace = (id) => {
    setSelectedPengajuanId(id);
  };

  // Tutup Modal Workspace
  const handleCloseWorkspace = () => {
    setSelectedPengajuanId(null);
  };

  // Callback setelah status atau keputusan diubah di modal
  const handleStatusUpdated = () => {
    reloadData();
  };

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* Header Halaman */}
      <div className="border-b border-line pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Portal Administrasi Program Studi
        </span>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          Verifikasi Pengajuan {stage}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          {description}
        </p>
      </div>

      {/* 1. Kartu Ringkasan Metrik Antrean */}
      <ApplicationReviewSummaryCards
        stage={stage}
        counts={counts}
        activeFilter={activeQuickFilter}
        onSelectFilter={handleSelectQuickFilter}
        loading={loading && items.length === 0}
      />

      {/* 2. Toolbar Pencarian & Filter */}
      <ApplicationReviewToolbar
        stage={stage}
        prerequisiteStage={prerequisiteStage}
        refreshing={listQuery.isFetching}
        search={search}
        onSearchChange={handleSearchChange}
        statusPengajuan={statusPengajuan}
        statusBerkas={statusBerkas}
        statusNilai={statusNilai}
        jalur={jalur}
        periode={periode}
        onStatusPengajuanChange={(val) => {
          setStatusPengajuan(val);
          setActiveQuickFilter('CUSTOM');
          setPage(1);
        }}
        onStatusBerkasChange={(val) => {
          setStatusBerkas(val);
          setActiveQuickFilter('CUSTOM');
          setPage(1);
        }}
        onStatusNilaiChange={(val) => {
          setStatusNilai(val);
          setActiveQuickFilter('CUSTOM');
          setPage(1);
        }}
        onJalurChange={(val) => {
          setJalur(val);
          setPage(1);
        }}
        onPeriodeChange={(val) => {
          setPeriode(val);
          setPage(1);
        }}
        periodeOptions={Array.isArray(periodsQuery.data) ? periodsQuery.data : []}
        onRefresh={reloadData}
        onReset={handleResetFilters}
        loading={loading}
      />

      {/* 4. Tabel Daftar Antrean Pengajuan ISCP */}
      <ApplicationBulkApproval stage={stage} approval={approval} disabled={loading || Boolean(error)} />
      <ApplicationReviewTable
        stage={stage}
        prerequisiteStage={prerequisiteStage}
        items={items}
        pagination={pagination}
        onPageChange={setPage}
        onOpenDetail={handleOpenWorkspace}
        onPrefetch={(id) => prefetchDetail(applicationApi.detailQuery(id), { live: true })}
        loading={loading}
        error={error}
        onRetry={reloadData}
        hasActiveFilter={Boolean(activeSearch.trim() || statusPengajuan || statusBerkas || statusNilai || jalur || periode || queryParams.antrean)}
        onResetFilter={handleResetFilters}
        selection={approval}
      />

      {/* 5. Modal Workspace Pemeriksaan Layar Penuh */}
      {selectedPengajuanId != null && <ApplicationReviewWorkspaceModal
        key={selectedPengajuanId}
        stage={stage}
        prerequisiteStage={prerequisiteStage}
        api={applicationApi}
        open
        pengajuanId={selectedPengajuanId}
        onClose={handleCloseWorkspace}
        onStatusUpdated={handleStatusUpdated}
        onDetailLoaded={approval.rememberDetail}
      />}
    </div>
  );
}
