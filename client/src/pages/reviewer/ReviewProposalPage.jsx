import PageTitle from '../../components/common/PageTitle.jsx';
import { useAcademicStage } from '../../context/AcademicStageContext.jsx';
import { useState } from 'react';
import useReviewerQueue from '../../hooks/useReviewerQueue.js';
import useReviewerQueueControls from '../../hooks/useReviewerQueueControls.js';
import { useToast } from '../../context/ToastContext.jsx';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import { IconCalendar } from '../../components/common/Icons.jsx';
import {
  BulkReviewModal,
  ReviewSummaryCards,
  ReviewToolbar,
  ReviewTaskTable,
  ReviewWorkspaceModal,
} from '../../components/reviewer/review-proposal/index.js';
import {
  downloadReviewerZip,
  reviewerError,
  saveReviewerBlob,
} from '../../services/reviewerProposal.js';

const scheduleDate = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
});
const scheduleLabels = {
  DIBUKA: 'Masa review sedang dibuka.',
  BELUM_DIBUKA: 'Masa review belum dibuka.',
  DITUTUP: 'Masa review sudah ditutup.',
  NONAKTIF: 'Jadwal review sedang nonaktif.',
};

/**
 * Antrean Review Proposal KP, ISCP, dan TA untuk Dosen Reviewer.
 */
export default function ReviewProposalPage() {
  const stage = useAcademicStage();
  const list = useReviewerQueue();
  const toast = useToast();

  const controls = useReviewerQueueControls(list);
  const { selected, clearSelection, workspace } = controls;
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const schedule = list.jadwal_review;

  const ready = !list.loading && !list.error;
  const canBulk = ready && selected.length > 0 && selected.length <= 50 &&
    selected.every((item) => item.eligible_layak_bulk);

  const reload = () => {
    clearSelection();
    return list.reload();
  };

  // Unduh berkas ZIP (terpilih atau seluruh tugas)
  const download = async (all = false) => {
    setBusy(true);
    try {
      const blob = await downloadReviewerZip(
        all ? null : selected.map((item) => item.pengajuan_id), stage
      );
      saveReviewerBlob(
        blob,
        all ? `Semua_Proposal_${stage}_Reviewer.zip` : `Proposal_${stage}_Pilihan.zip`
      );
      toast.success(
        all
          ? 'Seluruh berkas proposal berhasil diunduh dalam ZIP.'
          : `${selected.length} proposal pilihan berhasil diunduh dalam ZIP.`
      );
    } catch (error) {
      toast.error(await reviewerError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* 1. Header Halaman */}
      <div className="border-b border-slate-900/[0.06] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Portal Dosen Reviewer
        </span>
        <PageTitle className="mt-1">
          Review Proposal {stage}
        </PageTitle>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Periksa proposal yang ditugaskan kepada Anda dan berikan arahan perbaikan akademik.
        </p>
      </div>

      {!list.loading && !list.error && (
        <div role="status" className="flex items-start gap-3 rounded-[18px] border border-slate-900/[0.08] bg-white px-4 py-3">
          <IconCalendar className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink">Jadwal review proposal</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-secondary">
              {scheduleLabels[schedule?.status_jadwal] ?? 'Jadwal review belum diatur oleh Kaprodi.'}
              {schedule?.tanggal_buka && schedule?.tanggal_tutup && <>
                {' · '}{scheduleDate.format(new Date(schedule.tanggal_buka))} – {scheduleDate.format(new Date(schedule.tanggal_tutup))} WIB
              </>}
            </p>
          </div>
        </div>
      )}

      {/* Alert Error jika ada */}
      {list.error && (
        <ErrorBanner
          title="Gagal Memuat Antrean Review"
          message={list.error}
          onRetry={reload}
        />
      )}

      {/* 2. KPI Summary Cards */}
      <ReviewSummaryCards
        counts={list.counts}
        activeFilter={controls.activeQuickFilter}
        onSelectFilter={controls.selectQuickFilter}
        loading={list.loading}
      />

      {/* 3. Toolbar & Filter */}
      <ReviewToolbar
        refreshing={list.refreshing}
        search={list.search}
        onSearchChange={(val) => {
          clearSelection();
          list.setSearch(val);
        }}
        statusReview={list.query.status_review || ''}
        onStatusReviewChange={(val) => {
          clearSelection();
          list.setStatus(val);
        }}
        onRefresh={reload}
        onReset={controls.resetFilters}
        loading={list.loading}
        busy={busy}
        selectedCount={selected.length}
        canBulk={canBulk}
        canDownloadAll={ready && list.jadwal_review?.status_jadwal === 'DIBUKA'}
        onDownloadSelected={() => download(false)}
        onDownloadAll={() => download(true)}
        onOpenBulkReview={() => setBulkModalOpen(true)}
      />

      {/* 4. Data Table */}
      <ReviewTaskTable
        list={{
          ...list,
          setPage: (page) => {
            clearSelection();
            list.setPage(page);
          },
        }}
        selected={controls.selection}
        onSelect={controls.select}
        onSelectAll={controls.toggleSelectAll}
        onOpen={controls.setWorkspace}
        onResetFilter={controls.resetFilters}
      />

      {/* Modal Workspace Review */}
      {workspace !== null && (
        <ReviewWorkspaceModal
          key={workspace}
          id={workspace}
          initialItem={controls.workspaceItem}
          onClose={() => controls.setWorkspace(null)}
          onSaved={() => {
            toast.success('Hasil review berhasil disimpan.');
            reload();
          }}
          queueIndex={controls.queueIndex}
          queueTotal={controls.queueTotal}
          onPrevStudent={() => controls.stepWorkspace(-1)}
          onNextStudent={() => controls.stepWorkspace(1)}
        />
      )}

      {/* Modal Konfirmasi Layak Massal (Bulk Layak) */}
      <BulkReviewModal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        selected={selected}
        onSuccess={reload}
      />
    </div>
  );
}
