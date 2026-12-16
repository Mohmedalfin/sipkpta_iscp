import PageTitle from '../../components/common/PageTitle.jsx';
import { useAcademicStage } from '../../context/AcademicStageContext.jsx';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import BimbinganCompletionPanel from '../../components/mahasiswa/bimbingan/BimbinganCompletionPanel.jsx';
import { isContinuationStage } from '../../services/academicStage.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { bimbinganErrorMessage, fetchBimbinganContext } from '../../services/bimbinganMahasiswa.js';
import { BIMBINGAN_QUERY, isRealtimeQuery } from '../../services/realtimeQueries.js';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import StudentPageLoadError from '../../components/mahasiswa/StudentPageLoadError.jsx';
import { StudentGuidanceSkeleton } from '../../components/mahasiswa/StudentPageSkeleton.jsx';
import useBimbinganMahasiswaList from '../../hooks/useBimbinganMahasiswaList.js';
import useStudentGuidanceCompletion from '../../hooks/useStudentGuidanceCompletion.js';
import {
  BimbinganDetailModal,
  BimbinganFormModal,
  BimbinganLockedState,
  BimbinganProgressCard,
  BimbinganTable,
  BimbinganToolbar,
} from '../../components/mahasiswa/bimbingan/index.js';

function isCompletedGuidance(stage, application) {
  return isContinuationStage(stage) && application?.status_pengerjaan === 'SELESAI';
}

export default function BimbinganMahasiswaPage() {
  const stage = useAcademicStage();
  const [query] = useSearchParams();
  const applicationId = isContinuationStage(stage) ? query.get('pengajuan_id') || null : null;
  const context = useQuery({
    queryKey: [BIMBINGAN_QUERY.context, stage, applicationId],
    queryFn: ({ signal }) => fetchBimbinganContext({ signal, stage, applicationId }),
  });
  const activeApplication = context.data;
  const completed = isCompletedGuidance(stage, activeApplication);
  const pengajuanId = activeApplication?.bimbingan_aktif || completed ? activeApplication.id : null;
  const appError = context.error
    ? bimbinganErrorMessage(context.error, `Gagal memverifikasi status pengajuan ${stage}.`, stage)
    : '';
  const retryContext = () => context.refetch({ cancelRefetch: false });

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      <div className="border-b border-slate-900/[0.06] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Portal Akademik Mahasiswa
        </span>
        <PageTitle className="mt-1">
          Bimbingan {stage === 'KP' ? 'Kerja Praktik' : stage}
        </PageTitle>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Catat sesi konsultasi tatap muka maupun daring, pantau pemenuhan target minimal bimbingan, dan tinjau arahan Dosen Pembimbing Anda.
        </p>
      </div>
      {!pengajuanId && context.isRefetchError && (
        <ErrorBanner
          title="Gagal Menyegarkan Data Bimbingan"
          message={appError}
          onRetry={retryContext}
          retrying={context.isFetching}
        />
      )}
      {context.isPending ? (
        <StudentGuidanceSkeleton />
      ) : context.isLoadingError ? (
        <StudentPageLoadError title="Gagal Memuat Data Bimbingan" description={appError}
          onRetry={retryContext} retrying={context.isFetching} />
      ) : pengajuanId ? (
        <ActiveBimbingan
          key={stage + ":" + pengajuanId}
          application={activeApplication}
          context={context}
          contextRefreshError={context.isRefetchError ? appError : ""}
          readOnly={completed}
        />
      ) : activeApplication !== undefined && (
        <BimbinganLockedState application={activeApplication} />
      )}
    </div>
  );
}

function ActiveBimbingan({ application, context, contextRefreshError, readOnly }) {
  const stage = useAcademicStage();
  const pengajuanId = application.id;
  const supervisor = application.pembimbing?.dosen;
  const topikJudul = application.versi_topik?.judul_penelitian ?? '';
  const list = useBimbinganMahasiswaList(pengajuanId);
  const completion = useStudentGuidanceCompletion(stage, pengajuanId, readOnly);
  const refreshError = contextRefreshError || list.refreshError || completion.error;
  const refreshing = context.isFetching || list.refreshing || completion.refreshing;
  const queryClient = useQueryClient();
  const [form, setForm] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [entry, setEntry] = useState(null);
  const hasSummary = readOnly || list.progres !== undefined;
  if (!entry && !list.initialLoading && !completion.loading) {
    setEntry({ animateSummary: hasSummary });
  }

  function handleFormChange(type = 'bimbingan.updated') {
    const events = [{ type, resource_id: pengajuanId, tahap: stage }];
    void queryClient.invalidateQueries({
      predicate: (query) => isRealtimeQuery(query.queryKey, events),
    }, { cancelRefetch: false });
  }

  async function handleManualRefresh() {
    const result = await context.refetch({ cancelRefetch: false });
    const refreshed = result.data;
    if (result.isSuccess && refreshed?.id === pengajuanId &&
        (refreshed.bimbingan_aktif || isCompletedGuidance(stage, refreshed))) {
      await list.reload();
    }
  }

  function retryFailedReads() {
    return Promise.all([
      contextRefreshError && context.refetch({ cancelRefetch: false }),
      (list.error || list.refreshError) && list.reload(),
      completion.retryFailed(),
    ]);
  }

  function openRevision(item) {
    setDetailId(null);
    setForm({ mode: 'revision', item });
  }

  if (!entry) return <StudentGuidanceSkeleton />;

  return (
    <>
      {!list.error && (
        <ErrorBanner title="Gagal Memperbarui Data Bimbingan" message={refreshError}
          onRetry={retryFailedReads} retrying={refreshing} />
      )}
      {hasSummary && (
        <div className={entry.animateSummary ? 'page-entrance-item space-y-6' : 'space-y-6'}>
          {readOnly && <BimbinganCompletionPanel stage={stage} completion={completion} />}
          {list.progres !== undefined && <BimbinganProgressCard progres={list.progres} />}
        </div>
      )}
      <div className="page-entrance-item [--entrance-delay:40ms]">
        <BimbinganToolbar
          search={list.search}
          onSearchChange={list.setSearch}
          statusFilter={list.statusFilter}
          onStatusFilterChange={list.setStatusFilter}
          jenisFilter={list.jenisFilter}
          onJenisFilterChange={list.setJenisFilter}
          onRefresh={handleManualRefresh}
          refreshing={context.isFetching || list.refreshing}
          onReset={list.resetFilters}
          hasActiveFilter={list.hasActiveFilter}
          onOpenCreate={readOnly ? undefined : () => setForm({ mode: 'create' })}
        />
      </div>
      <div className="page-entrance-item [--entrance-delay:80ms]">
        <BimbinganTable
          items={list.items}
          loading={list.loading}
          error={list.error}
          onRetry={retryFailedReads}
          retrying={refreshing}
          hasActiveFilter={list.hasActiveFilter}
          onResetFilter={list.resetFilters}
          pagination={list.pagination}
          onPageChange={list.setPage}
          onOpenDetail={(item) => setDetailId(item.id)}
          onEditDraft={readOnly ? undefined : (item) => setForm({ mode: 'edit_draft', item })}
          onRevise={readOnly ? undefined : openRevision}
        />
      </div>
      {form && !readOnly && (
        <BimbinganFormModal
          isOpen
          onClose={() => setForm(null)}
          pengajuanId={pengajuanId}
          initialData={form.item}
          mode={form.mode}
          onSuccess={handleFormChange}
          supervisor={supervisor}
          topikJudul={topikJudul}
        />
      )}
      {detailId && (
        <BimbinganDetailModal
          key={detailId}
          isOpen
          onClose={() => setDetailId(null)}
          pengajuanId={pengajuanId}
          bimbinganId={detailId}
          supervisor={supervisor}
          topikJudul={topikJudul}
          onOpenRevision={readOnly ? undefined : openRevision}
        />
      )}
    </>
  );
}
