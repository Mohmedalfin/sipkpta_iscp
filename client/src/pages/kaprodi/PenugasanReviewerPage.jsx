import useKpQueue from '../../hooks/useKpQueue.js';
import useAssignmentDraftSelection from '../../hooks/useAssignmentDraftSelection.js';
import ConfirmAssignmentDrafts from '../../components/kaprodi/ConfirmAssignmentDrafts.jsx';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import ProcessScheduleSettings from '../../components/kaprodi/ProcessScheduleSettings.jsx';
import {
  AssignReviewerModal,
  ReviewerSummaryCards,
  ReviewerTable,
  ReviewerToolbar,
} from '../../components/kaprodi/penugasan-reviewer/index.js';
import {
  fetchReviewSchedules, saveReviewSchedule,
  kaprodiReviewerKpErrorMessage,
  canPublishReviewerDraft, fetchKaprodiKpApplications, publishReviewerDrafts,
} from '../../services/kaprodiReviewerKp.js';
import { useToast } from '../../context/ToastContext.jsx';
import { readKaprodiWorkspaceContext } from '../../services/academicStage.js';

const scheduleSettings = {
  id: 'review-schedule',
  title: 'Jadwal review proposal',
  actionLabel: 'Atur jadwal review',
  description: 'Tentukan periode dan waktu review proposal.',
  processLabel: 'review',
  successMessage: 'Jadwal review tersimpan.',
  quotaLabel: 'Kuota Reviewer',
  quotaPath: '/kaprodi/penugasan-reviewer/kuota',
  saveSchedule: saveReviewSchedule,
  errorMessage: kaprodiReviewerKpErrorMessage,
};

/**
 * Halaman Penugasan Reviewer KP/ISCP untuk Ketua Program Studi (Kaprodi)
 * Rute: /kaprodi/penugasan-reviewer?tahap=KP|ISCP
 */
export default function PenugasanReviewerPage({ stage: propStage }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const context = readKaprodiWorkspaceContext(searchParams);
  const stage = propStage || (searchParams.get('tahap') === 'ISCP' ? 'ISCP' : 'KP');
  const scheduleKey = ['kaprodi-review-schedules', stage];
  const schedule = useQuery({ queryKey: scheduleKey, queryFn: ({ signal }) => fetchReviewSchedules(stage, signal) });
  const toast = useToast();

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
  });

  // Filter States
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [statusPenugasan, setStatusPenugasan] = useState('');
  const [statusPengajuan, setStatusPengajuan] = useState('');
  const [sort, setSort] = useState('baru');
  const [activeQuickFilter, setActiveQuickFilter] = useState('ALL');

  // Modal Kerja Penugasan Individual (Tahap 2)
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedPengajuanId, setSelectedPengajuanId] = useState(null);

  // Reset state saat tahap berganti
  useEffect(() => {
    setSelectedPengajuanId(null);
    setAssignModalOpen(false);
    setActiveQuickFilter('ALL');
    setStatusPenugasan('');
    setStatusPengajuan('');
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, [stage]);

  // Debounce search input
  const searchTimeoutRef = useRef(null);
  const handleSearchChange = (val) => {
    setSearch(val);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setActiveSearch(val);
      setPagination((prev) => ({ ...prev, page: 1 }));
    }, 400);
  };

  /**
   * Mengambil data antrean pengajuan dari backend
   */
  const filters = {
    q: activeSearch,
    status_penugasan_reviewer: statusPenugasan,
    status_pengajuan: statusPengajuan,
    sort,
    tahap: stage,
    ...context,
  };
  const queue = useKpQueue('kaprodi', { ...filters, page: pagination.page, limit: pagination.limit });
  const loadData = queue.reload;
  const loading = queue.isPending || queue.isPlaceholderData;
  const error = queue.error ? kaprodiReviewerKpErrorMessage(queue.error) : '';
  const items = queue.data?.items ?? [];
  const selection = useAssignmentDraftSelection(filters, items, loadData, {
    isReady: canPublishReviewerDraft, fetchRows: fetchKaprodiKpApplications, publishRows: publishReviewerDrafts,
    errorMessage: kaprodiReviewerKpErrorMessage, label: 'Reviewer',
    needsReason: ({ draf_reviewer }) => draf_reviewer.aktif.some((active) =>
      !draf_reviewer.pilihan.some((draft) => draft.dosen_id === active.dosen_id)),
  });
  const summary = queue.summary?.summary;
  const counts = {
    belumAda: summary?.BELUM_DITUGASKAN ?? 0,
    sudahAda: (summary?.DALAM_REVIEW ?? 0) + (summary?.REVIEW_SELESAI ?? 0),
    sudahAcc: summary?.ACC ?? 0,
    total: queue.summary?.pagination?.total ?? 0,
  };

  useEffect(() => {
    if (queue.error) toast.error(kaprodiReviewerKpErrorMessage(queue.error));
  }, [queue.error, toast]);

  useEffect(() => () => clearTimeout(searchTimeoutRef.current), []);

  // Handler Ganti Halaman
  const handlePageChange = (newPage) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  function changePeriod(periodId) {
    const params = new URLSearchParams(searchParams);
    params.delete('pengajuan_id');
    if (periodId) params.set('periode', periodId);
    else params.delete('periode');
    setPagination((previous) => ({ ...previous, page: 1 }));
    setSearchParams(params, { replace: true });
  }

  // Handler Filter Cepat dari Summary Cards
  const handleSelectQuickFilter = (cardId) => {
    setActiveQuickFilter(cardId);
    setPagination((prev) => ({ ...prev, page: 1 }));

    if (cardId === 'BELUM_ADA') {
      setStatusPenugasan('BELUM_ADA');
      setStatusPengajuan('');
    } else if (cardId === 'SUDAH_ADA') {
      setStatusPenugasan('SUDAH_ADA');
      setStatusPengajuan('');
    } else if (cardId === 'ACC') {
      setStatusPenugasan('');
      setStatusPengajuan('ACC');
    } else {
      setStatusPenugasan('');
      setStatusPengajuan('');
    }
  };

  // Handler Reset Filter
  const handleResetFilters = () => {
    clearTimeout(searchTimeoutRef.current);
    if (context.periode || context.pengajuan_id) setSearchParams({ tahap: stage }, { replace: true });
    setSearch('');
    setActiveSearch('');
    setStatusPenugasan('');
    setStatusPengajuan('');
    setSort('baru');
    setActiveQuickFilter('ALL');
    selection.clear();
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  // Handler Buka Modal Penugasan Individual
  const handleOpenAssign = (item) => {
    setSelectedPengajuanId(item.id);
    setAssignModalOpen(true);
  };

  // Handler Tutup Modal Penugasan Individual
  const handleCloseAssignModal = () => {
    setAssignModalOpen(false);
    setSelectedPengajuanId(null);
  };

  // Hitung Index & Total untuk Navigasi Antrean Modal
  const queueIndex =
    selectedPengajuanId && items.length > 0
      ? items.findIndex((i) => i.id === selectedPengajuanId) + 1
      : 1;
  const queueTotal = items.length;

  const handlePrevStudent = () => {
    const currentIndex = items.findIndex((i) => i.id === selectedPengajuanId);
    if (currentIndex > 0) {
      setSelectedPengajuanId(items[currentIndex - 1].id);
    }
  };

  const handleNextStudent = () => {
    const currentIndex = items.findIndex((i) => i.id === selectedPengajuanId);
    if (currentIndex >= 0 && currentIndex < items.length - 1) {
      setSelectedPengajuanId(items[currentIndex + 1].id);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* 1. Header Halaman */}
      <div className="border-b border-slate-900/[0.06] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Portal Ketua Program Studi
        </span>
        <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
          Penugasan Reviewer {stage}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          {stage === 'ISCP'
            ? 'Tetapkan dosen penelaah proposal Information Systems Capstone Project untuk memvalidasi kelayakan akademik mahasiswa Program Studi.'
            : 'Tetapkan dosen penelaah proposal Kerja Praktik untuk memvalidasi kelayakan akademik mahasiswa Program Studi.'}
        </p>
      </div>

      <ProcessScheduleSettings key={stage} stage={stage} periodId={context.periode}
        query={schedule} queryKey={scheduleKey} settings={scheduleSettings} onSaved={loadData} />

      {/* Alert Error jika ada */}
      <ErrorBanner
        title="Gagal Memuat Data Penugasan Reviewer"
        message={error}
        onRetry={loadData}
      />

      {/* 1. Summary KPI Cards */}
      <ReviewerSummaryCards
        counts={counts}
        activeFilter={activeQuickFilter}
        onSelectFilter={handleSelectQuickFilter}
        loading={loading}
        stage={stage}
      />

      {/* 2. Toolbar & Filter */}
      <ReviewerToolbar
        refreshing={queue.refreshing}
        search={search}
        onSearchChange={handleSearchChange}
        statusPenugasan={statusPenugasan}
        onStatusPenugasanChange={(val) => {
          setStatusPenugasan(val);
          setActiveQuickFilter('ALL');
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        statusPengajuan={statusPengajuan}
        onStatusPengajuanChange={(val) => {
          setStatusPengajuan(val);
          setActiveQuickFilter('ALL');
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        sort={sort}
        onSortChange={(val) => {
          setSort(val);
          setPagination((prev) => ({ ...prev, page: 1 }));
        }}
        onRefresh={loadData}
        onReset={handleResetFilters}
        loading={loading}
        selectedCount={selection.selectedIds.length}
        periods={schedule.data ?? []}
        period={context.periode ? String(context.periode) : ''}
        onPeriodChange={changePeriod}
        onOpenPublish={selection.confirm}
        onSelectReady={selection.selectAllReady}
        selectingReady={selection.selectingReady}
      />

      {/* 3. Data Table */}
      <ReviewerTable
        items={items}
        loading={loading}
        error={error}
        onRetry={loadData}
        pagination={queue.data?.pagination ?? pagination}
        onPageChange={handlePageChange}
        selectedIds={selection.selectedIds}
        onToggleSelect={selection.toggle}
        onToggleSelectAll={selection.togglePage}
        onOpenAssign={handleOpenAssign}
        onResetFilter={handleResetFilters}
        hasActiveFilter={Boolean(
          activeSearch.trim() || statusPenugasan || statusPengajuan || sort !== 'baru' || context.periode || context.pengajuan_id
        )}
        stage={stage}
      />

      {/* 4. Modal Kerja Penugasan Reviewer Individual (Tahap 2) */}
      <AssignReviewerModal
        open={assignModalOpen}
        onClose={handleCloseAssignModal}
        pengajuanId={selectedPengajuanId}
        onDraftSaved={selection.draftSaved}
        queueIndex={queueIndex}
        queueTotal={queueTotal}
        onPrevStudent={handlePrevStudent}
        onNextStudent={handleNextStudent}
        stage={stage}
      />

      <ConfirmAssignmentDrafts selection={selection} stage={stage} label="Reviewer"
        currentNames={(row) => row.draf_reviewer.aktif.map(({ dosen }) => dosen.nama_lengkap).join(', ')}
        draftNames={(row) => row.draf_reviewer.pilihan.map(({ dosen }) => dosen.nama_lengkap).join(', ')} />
    </div>
  );
}
