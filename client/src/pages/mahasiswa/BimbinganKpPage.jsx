import { useAcademicStage } from '../../context/AcademicStageContext.jsx';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ISCP } from '../../services/iscp.js';
import { QueryState, panelClass, useIscpQuery } from '../../components/iscp/WorkspaceUi.jsx';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { bimbinganErrorMessage, fetchBimbinganContext } from '../../services/bimbinganMahasiswa.js';
import { BIMBINGAN_QUERY, isRealtimeQuery } from '../../services/realtimeQueries.js';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import { ContentStatePanel } from '../../components/common/ContentState.jsx';
import { StudentGuidanceProgressSkeleton, StudentGuidanceSkeleton } from '../../components/mahasiswa/StudentPageSkeleton.jsx';
import useBimbinganMahasiswaList from '../../hooks/useBimbinganMahasiswaList.js';
import {
  BimbinganDetailModal,
  BimbinganFormModal,
  BimbinganLockedState,
  BimbinganProgressCard,
  BimbinganSupervisorCard,
  BimbinganTable,
  BimbinganToolbar,
} from '../../components/mahasiswa/bimbingan/index.js';

export default function BimbinganKpPage() {
  const stage = useAcademicStage();
  const [query] = useSearchParams();
  const applicationId = stage === 'ISCP' ? query.get('pengajuan_id') : null;
  const context = useQuery({
    queryKey: [BIMBINGAN_QUERY.context, stage, applicationId],
    queryFn: ({ signal }) => fetchBimbinganContext({ signal, stage, applicationId }),
  });
  const activeApplication = context.data;
  const completed = stage === 'ISCP' && activeApplication?.status_pengerjaan === 'SELESAI';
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
        <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
          Bimbingan {stage === 'ISCP' ? 'ISCP' : 'Kerja Praktik'}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Catat sesi konsultasi tatap muka maupun daring, pantau pemenuhan target minimal bimbingan, dan tinjau arahan Dosen Pembimbing Anda.
        </p>
      </div>
      {context.isRefetchError && (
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
        <ContentStatePanel error title="Gagal Memuat Data Bimbingan" description={appError}
          onAction={retryContext} busy={context.isFetching} />
      ) : pengajuanId ? (
        <ActiveBimbingan
          key={pengajuanId}
          application={activeApplication}
          context={context}
          readOnly={completed}
        />
      ) : activeApplication !== undefined && (
        <BimbinganLockedState application={activeApplication} />
      )}
    </div>
  );
}

function ActiveBimbingan({ application, context, readOnly }) {
  const stage = useAcademicStage();
  const pengajuanId = application.id;
  const supervisor = application.pembimbing?.dosen;
  const topikJudul = application.versi_topik?.judul_penelitian ?? '';
  const list = useBimbinganMahasiswaList(pengajuanId);
  const queryClient = useQueryClient();
  const [form, setForm] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const proof = useIscpQuery('iscp-student-completion', ISCP.studentCompletion + '/' + pengajuanId, undefined, readOnly);
  const eligibility = useIscpQuery('iscp-ta', ISCP.ta, undefined, readOnly);

  function handleFormChange(type = 'bimbingan.updated') {
    const events = [{ type, resource_id: pengajuanId, ...(stage === 'ISCP' ? { tahap: stage } : {}) }];
    void queryClient.invalidateQueries({
      predicate: (query) => isRealtimeQuery(query.queryKey, events),
    }, { cancelRefetch: false });
  }

  async function handleManualRefresh() {
    const result = await context.refetch({ cancelRefetch: false });
    if (result.isSuccess && (result.data?.bimbingan_aktif || readOnly) && result.data.id === pengajuanId) {
      await list.reload();
    }
  }

  function openRevision(item) {
    setDetailId(null);
    setForm({ mode: 'revision', item });
  }

  return (
    <>
      {readOnly && <section role="status" className={panelClass + ' space-y-2 text-sm text-secondary'}>
        <h2 className="font-bold text-ink">ISCP selesai</h2>
        <QueryState query={proof}>{({ penyelesaian }) => penyelesaian && <p>
          Bukti ACC #{penyelesaian.id}. {penyelesaian.jumlah_bimbingan_saat_acc} sesi tervalidasi saat ACC.
        </p>}</QueryState>
        <QueryState query={eligibility}>{(data) => <p>{data.basic_prerequisite_met
          ? 'Prasyarat dasar TA terpenuhi. Kelayakan akhir mengikuti aturan pengajuan TA.'
          : 'Prasyarat dasar TA belum terpenuhi.'}</p>}</QueryState>
      </section>}
      <BimbinganSupervisorCard application={application} pembimbing={application.pembimbing} />
      {list.loading && !list.progres
        ? <StudentGuidanceProgressSkeleton />
        : !list.error && <BimbinganProgressCard progres={list.progres} />}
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
      <ErrorBanner title="Gagal Menyegarkan Catatan Bimbingan" message={list.refreshError}
        onRetry={list.reload} retrying={list.refreshing} />
      <BimbinganTable
        items={list.items}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        retrying={list.refreshing}
        hasActiveFilter={list.hasActiveFilter}
        onResetFilter={list.resetFilters}
        pagination={list.pagination}
        onPageChange={list.setPage}
        onOpenDetail={(item) => setDetailId(item.id)}
        onEditDraft={readOnly ? undefined : (item) => setForm({ mode: 'edit_draft', item })}
        onRevise={readOnly ? undefined : openRevision}
      />
      {form && (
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
