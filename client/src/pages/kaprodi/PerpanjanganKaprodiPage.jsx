import PageTitle from '../../components/common/PageTitle.jsx';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import {
  ExtensionBulkApprovalDialog, ExtensionSummaryCards, ExtensionTable, ExtensionToolbar, ExtensionWorkspaceModal,
} from '../../components/kaprodi/perpanjangan/index.js';
import useAssignmentDraftSelection from '../../hooks/useAssignmentDraftSelection.js';
import { useDetailPrefetch } from '../../hooks/useDetailQuery.js';
import useKaprodiExtensionList from '../../hooks/useKaprodiExtensionList.js';
import { fetchReviewSchedules } from '../../services/kaprodiReviewerKp.js';
import {
  canApproveExtension, fetchKaprodiExtensions, kaprodiExtensionApi, kaprodiExtensionDetailQuery,
  kaprodiExtensionErrorMessage,
} from '../../services/kaprodiPerpanjangan.js';
import {
  readKaprodiWorkspaceContext, readKaprodiWorkspaceStage, withKaprodiWorkspacePeriod,
} from '../../services/academicStage.js';

const BULK_MESSAGES = {
  published: (total) => `${total} perpanjangan disetujui.`,
  failed: 'ACC massal perpanjangan gagal.',
  nothingReady: 'Tidak ada perpanjangan yang siap ACC dalam filter ini.',
};

/** Antrean perpanjangan KP, ISCP, dan TA untuk Kaprodi, dengan ACC massal untuk yang sudah siap. */
export default function PerpanjanganKaprodiPage({ stage: propStage, stageNavigation }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const context = readKaprodiWorkspaceContext(searchParams);
  const stage = propStage ?? readKaprodiWorkspaceStage(searchParams.get('tahap'));
  const list = useKaprodiExtensionList(stage, { periode: context.periode });
  const periods = useQuery({
    queryKey: ['kaprodi-review-schedules', stage],
    queryFn: ({ signal }) => fetchReviewSchedules(stage, signal),
  });
  const [openId, setOpenId] = useState(null);
  const { items, reload } = list;

  useEffect(() => setOpenId(null), [stage]);

  // `draf_siap` ialah kunci milik penetapan draf; ACC massal hanya memakai filter kesiapan.
  const selection = useAssignmentDraftSelection(list.params, items, reload, {
    isReady: canApproveExtension, label: 'ACC', needsReason: () => false,
    fetchRows: ({ draf_siap: _draft, ...params }, options) =>
      fetchKaprodiExtensions({ ...params, kesiapan: 'SIAP_ACC' }, options),
    publishRows: (_stage, rows) => kaprodiExtensionApi.approveBulk(rows.map((row) => row.id)),
    errorMessage: kaprodiExtensionErrorMessage, messages: BULK_MESSAGES,
  });

  const index = items.findIndex((row) => row.id === openId);
  const prefetch = useDetailPrefetch((id) => kaprodiExtensionDetailQuery(id), { items, index, enabled: openId != null });
  const go = (offset) => setOpenId(items[index + offset]?.id ?? openId);

  const hasActiveFilter = Boolean(list.term || list.filters.status || list.filters.topic || list.filters.fileStatus
    || list.filters.readiness || list.filters.sort !== 'baru' || context.periode);

  function changePeriod(periodId) {
    list.change({});
    setSearchParams(withKaprodiWorkspacePeriod(searchParams, periodId), { replace: true });
  }

  function resetFilters() {
    list.reset();
    selection.clear();
    if (context.periode || context.pengajuan_id) setSearchParams({ tahap: stage }, { replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      <div className="border-b border-slate-900/[0.06] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Portal Ketua Program Studi</span>
        <PageTitle className="mt-1">Perpanjangan {stage}</PageTitle>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Periksa berkas, pantau review proposal, lalu putuskan permohonan perpanjangan {stage} mahasiswa.
        </p>
      </div>

      {stageNavigation}

      <ErrorBanner title="Gagal Memuat Perpanjangan" message={list.error} onRetry={reload} />

      <ExtensionSummaryCards summary={list.summary} stage={stage} loading={list.loading}
        activeFilter={list.filters.readiness || 'ALL'}
        onSelectFilter={(id) => list.change({ readiness: id === 'ALL' ? '' : id })} />

      <ExtensionToolbar search={list.search} onSearchChange={list.setSearch}
        filters={list.filters} onFilterChange={list.change} onReset={resetFilters} hasActiveFilter={hasActiveFilter}
        periods={periods.data ?? []} period={context.periode ? String(context.periode) : ''} onPeriodChange={changePeriod}
        loading={list.loading} refreshing={list.refreshing} onRefresh={reload}
        selectedCount={selection.selectedIds.length} selectingReady={selection.selectingReady}
        onSelectReady={selection.selectAllReady} onOpenApprove={selection.confirm} />

      <ExtensionTable items={items} loading={list.loading} error={list.error} onRetry={reload}
        pagination={list.pagination} onPageChange={list.setPage}
        selectedIds={selection.selectedIds} onToggleSelect={selection.toggle} onToggleSelectAll={selection.togglePage}
        onOpen={(row) => setOpenId(row.id)} onPrefetch={prefetch} onResetFilter={resetFilters}
        hasActiveFilter={hasActiveFilter} stage={stage} />

      <ExtensionWorkspaceModal open={openId != null} onClose={() => setOpenId(null)} applicationId={openId}
        preview={items[index]?.mahasiswa} queueIndex={index + 1} queueTotal={items.length}
        onPrev={() => go(-1)} onNext={() => go(1)} stage={stage} />

      <ExtensionBulkApprovalDialog selection={selection} stage={stage} />
    </div>
  );
}
