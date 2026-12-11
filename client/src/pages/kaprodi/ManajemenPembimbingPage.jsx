import { useQuery } from '@tanstack/react-query';
import useAssignmentDraftSelection from '../../hooks/useAssignmentDraftSelection.js';
import ConfirmAssignmentDrafts from '../../components/kaprodi/ConfirmAssignmentDrafts.jsx';
import ProcessScheduleSettings from '../../components/kaprodi/ProcessScheduleSettings.jsx';
import {
  canPublishSupervisorDraft, fetchDispositionSchedules, fetchKaprodiFinalisasiKpList,
  kaprodiFinalisasiKpErrorMessage, publishSupervisorDrafts, saveDispositionSchedule, kaprodiFinalisasiDetailQuery,
} from '../../services/kaprodiFinalisasiKp.js';
import { usePrefetchDetail, usePrefetchQueueNeighbors } from '../../hooks/useDetailQuery.js';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import {
  PembimbingSummaryCards,
  PembimbingTable,
  PembimbingToolbar,
  FinalisasiWorkspaceModal,
} from '../../components/kaprodi/manajemen-pembimbing/index.js';
import useKaprodiFinalisasiKpList from '../../hooks/useKaprodiFinalisasiKpList.js';
import { readKaprodiWorkspaceContext, readKaprodiWorkspaceStage, supervisorSourceStage, withKaprodiWorkspacePeriod } from '../../services/academicStage.js';

const scheduleSettings = {
  id: 'disposition',
  title: 'Jadwal disposisi pembimbing',
  actionLabel: 'Atur jadwal disposisi',
  description: 'Tentukan periode dan waktu disposisi pembimbing.',
  processLabel: 'disposisi',
  successMessage: 'Jadwal disposisi tersimpan.',
  quotaLabel: 'Kuota bimbingan',
  quotaPath: '/kaprodi/manajemen-pembimbing/kuota',
  saveSchedule: saveDispositionSchedule,
  errorMessage: kaprodiFinalisasiKpErrorMessage,
};

/**
 * Halaman Manajemen Pembimbing KP, ISCP, dan TA.
 */
export default function ManajemenPembimbingPage({ stage: propStage }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const context = readKaprodiWorkspaceContext(searchParams);
  const stage = propStage ?? readKaprodiWorkspaceStage(searchParams.get('tahap'));
  const list = useKaprodiFinalisasiKpList(stage, context);

  const scheduleKey = ['kaprodi-disposition-schedules', stage];
  const schedule = useQuery({ queryKey: scheduleKey,
    queryFn: ({ signal }) => fetchDispositionSchedules(stage, signal) });
  const filters = { tahap: stage, q: list.query.q, sort: list.query.sort,
    status_finalisasi: list.query.status_finalisasi, ...context };
  const selection = useAssignmentDraftSelection(filters, list.loading ? [] : list.items, list.reload, {
    isReady: canPublishSupervisorDraft, fetchRows: fetchKaprodiFinalisasiKpList, publishRows: publishSupervisorDrafts,
    errorMessage: kaprodiFinalisasiKpErrorMessage, label: 'Pembimbing', needsReason: (row) => Boolean(row.pembimbing),
  });

  // State Modal Workspace (Tahap 2)
  const [selectedPengajuanId, setSelectedPengajuanId] = useState(null);
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);

  // Reset seleksi saat tahap berganti
  useEffect(() => {
    setSelectedPengajuanId(null);
    setWorkspaceModalOpen(false);
  }, [stage]);

  // Handler filter cepat kartu ringkasan KPI
  const handleSelectQuickFilter = (status) => {
    list.setStatusFinalisasi(status);
  };

  // Handler buka workspace per pengajuan
  const handleOpenAction = (item) => {
    setSelectedPengajuanId(item.id);
    setWorkspaceModalOpen(true);
  };

  // Navigasi antrean di dalam modal workspace
  const currentIndex = list.items.findIndex((item) => item.id === selectedPengajuanId);
  const queueIndex = currentIndex >= 0 ? currentIndex + 1 : 1;
  const queueTotal = list.items.length;

  const toDetailQuery = (id) => kaprodiFinalisasiDetailQuery(id, stage);
  const prefetchDetail = usePrefetchDetail();
  usePrefetchQueueNeighbors({ ids: list.items.map((item) => item.id), index: currentIndex,
    toOptions: toDetailQuery, enabled: workspaceModalOpen && currentIndex >= 0, live: true });

  const handlePrevStudent = () => {
    if (currentIndex > 0) {
      setSelectedPengajuanId(list.items[currentIndex - 1].id);
    }
  };

  const handleNextStudent = () => {
    if (currentIndex >= 0 && currentIndex < list.items.length - 1) {
      setSelectedPengajuanId(list.items[currentIndex + 1].id);
    }
  };

  const handleCloseWorkspace = () => {
    setWorkspaceModalOpen(false);
    setSelectedPengajuanId(null);
  };

  function changePeriod(periodId) {
    list.setPage(1);
    setSearchParams(withKaprodiWorkspacePeriod(searchParams, periodId), { replace: true });
  }

  const handleResetFilters = () => {
    if (context.periode || context.pengajuan_id) setSearchParams({ tahap: stage }, { replace: true });
    list.resetFilters();
  };

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* 1. Header Halaman */}
      <div className="border-b border-slate-900/[0.06] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Portal Ketua Program Studi
        </span>
        <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
          {stage === 'KP' ? 'Finalisasi & Penetapan Pembimbing KP' : `Manajemen Pembimbing ${stage}`}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          {stage !== 'KP'
            ? `Tinjau kelayakan pewarisan pembimbing dari ${supervisorSourceStage(stage)} dan kelola penetapan Pembimbing ${stage}.`
            : 'Pemeriksaan kelayakan terpadu (berkas, nilai akademik, verifikasi data diri, review proposal) dan penetapan Dosen Pembimbing Kerja Praktik.'}
        </p>
      </div>

      <ProcessScheduleSettings key={stage} stage={stage} periodId={context.periode}
        query={schedule} queryKey={scheduleKey} settings={scheduleSettings}
        onSaved={() => { selection.clear(); void list.reload(); }} />

      {/* Banner Pesan Error jika request gagal */}
      <ErrorBanner
        title="Gagal Memuat Antrean Finalisasi"
        message={list.error || list.featureReason}
        onRetry={list.reload}
      />

      {/* KPI Summary Cards */}
      <PembimbingSummaryCards
        counts={list.counts}
        activeFilter={list.query.status_finalisasi}
        onSelectFilter={handleSelectQuickFilter}
        loading={list.loading}
        stage={stage}
      />

      {/* Toolbar Pencarian & Filter */}
      <PembimbingToolbar
        refreshing={list.refreshing}
        search={list.search}
        onSearchChange={list.setSearch}
        statusFinalisasi={list.query.status_finalisasi}
        onStatusFinalisasiChange={list.setStatusFinalisasi}
        sort={list.query.sort}
        onSortChange={list.setSort}
        onRefresh={list.reload}
        onReset={handleResetFilters}
        loading={list.loading}
        selectedCount={selection.selectedIds.length}
        onOpenPublish={selection.confirm}
        onSelectReady={selection.selectAllReady}
        selectingReady={selection.selectingReady}
        periods={schedule.data ?? []}
        period={String(context.periode ?? '')}
        onPeriodChange={changePeriod}
        stage={stage}
      />

      {/* Tabel Data Antrean Finalisasi */}
      <PembimbingTable
        items={list.items}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        selectedIds={selection.selectedIds}
        onToggleSelect={selection.toggle}
        onToggleSelectAll={selection.togglePage}
        onOpenAction={handleOpenAction}
        onPrefetch={(id) => prefetchDetail(toDetailQuery(id), { live: true })}
        pagination={list.pagination}
        onPageChange={list.setPage}
        hasActiveFilter={Boolean(
          list.search.trim() ||
            list.query.status_finalisasi ||
            list.query.sort !== 'baru' || context.periode || context.pengajuan_id
        )}
        onResetFilter={handleResetFilters}
        stage={stage}
      />

      {/* Workspace Modal Review Kelayakan, Penetapan & Penggantian Pembimbing (Tahap 2) */}
      <FinalisasiWorkspaceModal
        open={workspaceModalOpen}
        onClose={handleCloseWorkspace}
        pengajuanId={selectedPengajuanId}
        previewMahasiswa={list.items[currentIndex]?.mahasiswa}
        onDraftSaved={selection.draftSaved}
        queueIndex={queueIndex}
        queueTotal={queueTotal}
        onPrevStudent={handlePrevStudent}
        onNextStudent={handleNextStudent}
        stage={stage}
      />

      <ConfirmAssignmentDrafts selection={selection} stage={stage} label="Pembimbing"
        currentNames={(row) => row.pembimbing?.nama_lengkap || row.pembimbing?.dosen?.nama_lengkap}
        draftNames={(row) => row.draf_pembimbing.pilihan.dosen.nama_lengkap} />
    </div>
  );
}
