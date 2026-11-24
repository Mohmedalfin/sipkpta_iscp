import { useAcademicStage } from '../../context/AcademicStageContext.jsx';
import { useState } from 'react';
import useBimbinganPembimbingList from '../../hooks/useBimbinganPembimbingList.js';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import {
  BimbinganKpBulkModal,
  BimbinganKpReviewModal,
  BimbinganKpSummaryCards,
  BimbinganKpTable,
  BimbinganKpToolbar,
} from '../../components/pembimbing/bimbingan-kp/index.js';
import { useRealtimeChanges } from '../../context/ServerDataProvider.jsx';
import { toggleBimbinganSelection } from '../../utils/bimbinganSelection.js';

/**
 * Halaman Utama Telaah & Validasi Bimbingan KP untuk Dosen Pembimbing
 * Rute: /pembimbing/bimbingan-kp
 */
export default function BimbinganKpPage() {
  const stage = useAcademicStage();
  const list = useBimbinganPembimbingList();

  const enqueueChange = useRealtimeChanges();
  const [selection, setSelection] = useState(() => new Map());
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const selectedSessions = [...selection.values()];
  const selectedIds = [...selection.keys()];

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
    for (const id of ids) enqueueChange({ type: 'bimbingan.updated', resource_id: id, ...(stage === 'ISCP' ? { tahap: stage } : {}) });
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
      <div className="border-b border-slate-900/[0.06] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Portal Dosen Pembimbing
        </span>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          Bimbingan {stage === 'ISCP' ? 'ISCP' : 'Kerja Praktik (KP)'}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Tinjau catatan konsultasi mahasiswa bimbingan Anda, periksa ringkasan materi, dan berikan validasi atau arahan perbaikan.
        </p>
      </div>

      {/* 2. Banner Notifikasi Error Jaringan / Server */}
      {list.error && (
        <ErrorBanner
          title="Gagal Memuat Antrean Bimbingan"
          message={list.error}
          onRetry={list.reload}
        />
      )}

      {/* 3. Kartu Ringkasan Metrik KPI & Filter Cepat */}
      <BimbinganKpSummaryCards
        counts={list.counts}
        activeFilter={list.statusFilter}
        onSelectFilter={list.setStatusFilter}
        loading={list.summaryLoading}
      />

      {/* 4. Toolbar Pencarian & Filter */}
      <BimbinganKpToolbar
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
        onOpenBulk={() => setIsBulkModalOpen(true)}
      />

      {/* 5. Tabel Interaktif Daftar Bimbingan Mahasiswa */}
      <BimbinganKpTable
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
        <BimbinganKpReviewModal
          key={reviewTarget.id}
          isOpen
          sessionItem={reviewTarget}
          onClose={() => setReviewTarget(null)}
          onDecisionSuccess={handleDecisionSuccess}
        />
      )}

      {isBulkModalOpen && (
        <BimbinganKpBulkModal
          open
          onClose={() => setIsBulkModalOpen(false)}
          selectedSessions={selectedSessions}
          onSuccess={() => {
            refreshSessions(selectedSessions);
            setSelection(new Map());
          }}
          onClearSelection={() => {
            refreshSessions(selectedSessions);
            setSelection(new Map());
            setIsBulkModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
