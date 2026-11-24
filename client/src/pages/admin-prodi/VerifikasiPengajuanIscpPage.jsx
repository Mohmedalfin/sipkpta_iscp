import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api.js';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import {
  IscpAdminSummaryCards,
  IscpAdminTable,
  IscpAdminToolbar,
  IscpAdminWorkspaceModal,
} from '../../components/admin-prodi/verifikasi-pengajuan-iscp/index.js';
import {
  adminPengajuanIscpErrorMessage,
  fetchAdminIscpApplications,
} from '../../services/adminPengajuanIscp.js';
import { useToast } from '../../context/ToastContext.jsx';
import { refreshQueries } from '../../utils/refreshQueries.js';
import { ADMIN_ISCP_LIST_QUERY } from '../../services/realtimeQueries.js';

const PAGE_SIZE = 15;
const EMPTY_COUNTS = { perluDiperiksa: 0, perluPerbaikan: 0, siapPutusan: 0, sudahAcc: 0 };

/**
 * Halaman Verifikasi Pengajuan ISCP - Admin Program Studi
 * Menyediakan antrean pemeriksaan berkas, data akademik, dan persetujuan (ACC Administratif) ISCP
 */
export default function VerifikasiPengajuanIscpPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);

  // Filter States
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [statusPengajuan, setStatusPengajuan] = useState('');
  const [statusBerkas, setStatusBerkas] = useState('');
  const [statusNilai, setStatusNilai] = useState('');
  const [jalur, setJalur] = useState('');
  const [periode, setPeriode] = useState('');
  const [activeQuickFilter, setActiveQuickFilter] = useState('ALL');

  // Workspace Modal State
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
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
    queryKey: ['iscp-admin-periods'],
    queryFn: async ({ signal }) => {
      const res = await api.get('/api/admin-prodi/konfigurasi/periode-akademik', {
        params: { limit: 100 },
        signal,
      });
      const payload = res.data?.data;
      if (Array.isArray(payload)) return payload;
      if (Array.isArray(payload?.data)) return payload.data;
      if (Array.isArray(payload?.items)) return payload.items;
      return [];
    },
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
    queryKey: [ADMIN_ISCP_LIST_QUERY, queryParams],
    queryFn: ({ signal }) => fetchAdminIscpApplications(queryParams, { signal }),
  });

  const reloadData = () => refreshQueries(queryClient, [ADMIN_ISCP_LIST_QUERY]);
  const items = listQuery.data?.items || [];
  const counts = listQuery.data?.summary ?? EMPTY_COUNTS;
  const pagination = listQuery.data?.pagination ?? { page, limit: PAGE_SIZE, total: 0, total_pages: 1 };
  const loading = listQuery.isPending || listQuery.isPlaceholderData;
  const error = listQuery.error ? adminPengajuanIscpErrorMessage(listQuery.error) : '';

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
    setWorkspaceOpen(true);
  };

  // Tutup Modal Workspace
  const handleCloseWorkspace = () => {
    setWorkspaceOpen(false);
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
          Verifikasi Pengajuan ISCP
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Pemeriksaan berkas persyaratan, validasi kelayakan data akademik, dan persetujuan (ACC Administratif) pengajuan Capstone Project (ISCP) mahasiswa.
        </p>
      </div>

      {/* 1. Kartu Ringkasan Metrik Antrean */}
      <IscpAdminSummaryCards
        counts={counts}
        activeFilter={activeQuickFilter}
        onSelectFilter={handleSelectQuickFilter}
        loading={loading && items.length === 0}
      />

      {/* 2. Toolbar Pencarian & Filter */}
      <IscpAdminToolbar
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

      {/* 3. Pesan Error (jika ada) */}
      {error && (
        <ErrorBanner
          title="Gagal Memuat Antrean Pengajuan ISCP"
          message={error}
          onRetry={reloadData}
        />
      )}

      {/* 4. Tabel Daftar Antrean Pengajuan ISCP */}
      <IscpAdminTable
        items={items}
        pagination={pagination}
        onPageChange={setPage}
        onOpenDetail={handleOpenWorkspace}
        loading={loading}
        error={error}
        onRetry={reloadData}
        hasActiveFilter={Boolean(activeSearch.trim() || statusPengajuan || statusBerkas || statusNilai || jalur || periode || queryParams.antrean)}
        onResetFilter={handleResetFilters}
      />

      {/* 5. Modal Workspace Pemeriksaan Layar Penuh */}
      <IscpAdminWorkspaceModal
        open={workspaceOpen}
        pengajuanId={selectedPengajuanId}
        onClose={handleCloseWorkspace}
        onStatusUpdated={handleStatusUpdated}
      />
    </div>
  );
}
