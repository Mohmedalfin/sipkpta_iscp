import PageTitle from '../../components/common/PageTitle.jsx';
import { useAcademicStage } from '../../context/AcademicStageContext.jsx';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BimbinganBackLink } from '../../components/pembimbing/bimbingan/BimbinganNavigation.jsx';
import { supervisorGuidancePath } from '../../services/academicStage.js';
import useBimbinganPembimbingList from '../../hooks/useBimbinganPembimbingList.js';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import {
  BimbinganBulkModal,
  BimbinganReviewModal,
  BimbinganSummaryCards,
  BimbinganTable,
  BimbinganToolbar,
} from '../../components/pembimbing/bimbingan/index.js';
import { useRealtimeChanges } from '../../context/ServerDataProvider.jsx';
import { toggleBimbinganSelection } from '../../utils/bimbinganSelection.js';

export default function BimbinganPembimbingPage({ scope, header, applicationFilter }) {
  const stage = useAcademicStage();
  const { search } = useLocation();
  const list = useBimbinganPembimbingList(scope);

  const enqueueChange = useRealtimeChanges();
  const [selection, setSelection] = useState(() => new Map());
  const [bulkSelection, setBulkSelection] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const selectedSessions = [...selection.values()].filter((item) =>
    !scope || scope.applications.get(item.pengajuan_id)?.boleh_validasi);
  const selectedIds = selectedSessions.map(({ id }) => id);

  function handleToggleSelect(id) {
    const item = list.items.find((row) => row.id === id);
    if (!item) return;
    setSelection((previous) => {
      if (!previous.has(id)) return toggleBimbinganSelection(previous, [item]);
      const next = new Map(previous);
      next.delete(id);
      return next;
    });
  }

  function refreshSessions(sessions) {
    const ids = new Set(sessions.map((session) => session.pengajuan_id));
    for (const id of ids) enqueueChange({ type: 'bimbingan.updated', resource_id: id, tahap: stage });
  }

  function handleDecisionSuccess() {
    refreshSessions([reviewTarget]);
    setSelection((previous) => {
      if (!previous.has(reviewTarget.id)) return previous;
      const next = new Map(previous);
      next.delete(reviewTarget.id);
      return next;
    });
  }

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* 1. Header Halaman */}
      {header ?? <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
        <div>
          <PageTitle>
            Antrean Validasi Bimbingan {stage === 'KP' ? 'Kerja Praktik (KP)' : stage}
          </PageTitle>
          <p className="mt-1 text-sm text-secondary">Tinjau dan validasi sesi dari seluruh mahasiswa bimbingan Anda.</p>
        </div>
        <BimbinganBackLink to={supervisorGuidancePath(stage) + search} />
      </div>}

      {/* 2. Banner Notifikasi Error Jaringan / Server */}
      {list.error && (
        <ErrorBanner
          title="Gagal Memuat Antrean Bimbingan"
          message={list.error}
          onRetry={list.reload}
        />
      )}

      {/* 3. Kartu Ringkasan Metrik KPI & Filter Cepat */}
      {!scope && !list.summaryUnavailable && (
        <BimbinganSummaryCards
          counts={list.counts}
          activeFilter={list.statusFilter}
          onSelectFilter={list.setStatusFilter}
          loading={list.summaryLoading}
        />
      )}

      {/* 4. Toolbar Pencarian & Filter */}
      <BimbinganToolbar
        applicationFilter={applicationFilter}
        search={list.search}
        onSearchChange={list.setSearch}
        statusFilter={list.statusFilter}
        onStatusFilterChange={list.setStatusFilter}
        jenisFilter={list.jenisFilter}
        onJenisFilterChange={list.setJenisFilter}
        onRefresh={list.reload}
        refreshing={list.refreshing}
        onReset={list.resetFilters}
        hasActiveFilter={list.hasActiveFilter}
        selectedCount={selectedIds.length}
        onOpenBulk={() => setBulkSelection(selectedSessions)}
      />

      {/* 5. Tabel Interaktif Daftar Bimbingan Mahasiswa */}
      <BimbinganTable
        applications={scope?.applications}
        items={list.items}
        loading={list.loading}
        error={list.tableError}
        onRetry={list.reload}
        hasActiveFilter={list.hasActiveFilter}
        onResetFilter={list.resetFilters}
        pagination={list.pagination}
        onPageChange={list.setPage}
        selectedIds={selectedIds}
        onToggleSelect={handleToggleSelect}
        onToggleSelectAll={() => setSelection((previous) => toggleBimbinganSelection(previous, list.items))}
        onOpenReview={setReviewTarget}
      />

      {reviewTarget && (
        <BimbinganReviewModal
          key={reviewTarget.id}
          isOpen
          sessionItem={reviewTarget}
          onClose={() => setReviewTarget(null)}
          onDecisionSuccess={handleDecisionSuccess}
        />
      )}

      {bulkSelection && (
        <BimbinganBulkModal
          open
          onClose={() => setBulkSelection(null)}
          selectedSessions={bulkSelection}
          onSuccess={() => {
            refreshSessions(bulkSelection);
            setSelection(new Map());
          }}
          onClearSelection={() => {
            refreshSessions(bulkSelection);
            setSelection(new Map());
            setBulkSelection(null);
          }}
        />
      )}
    </div>
  );
}
