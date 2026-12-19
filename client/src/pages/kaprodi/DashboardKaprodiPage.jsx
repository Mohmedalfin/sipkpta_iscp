import { useState } from 'react';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import PageTitle from '../../components/common/PageTitle.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { ExtensionStatusPanel, ReviewerLoadPanel, SupervisorQuotaPanel } from '../../components/kaprodi/dashboard/KaprodiCapacityPanels.jsx';
import { KaprodiDashboardSkeleton, KaprodiDashboardStages, KaprodiDashboardSummary,
  KaprodiScheduleStrip } from '../../components/kaprodi/dashboard/KaprodiDashboardPanels.jsx';
import useKaprodiDashboard from '../../hooks/useKaprodiDashboard.js';

export default function DashboardKaprodiPage() {
  const dashboard = useKaprodiDashboard();
  const [entered, setEntered] = useState(false);
  if (!entered && !dashboard.pending) setEntered(true);
  const { stages } = dashboard;

  return (
    <div className="@container/kaprodi-dashboard mx-auto w-full max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <PageTitle>Dashboard Kaprodi</PageTitle>
          <p className="mt-1 text-sm text-secondary">Pantau perjalanan pengajuan per tahap, kapasitas dosen, dan jadwal proses.</p>
        </div>
        <RefreshButton title="Segarkan dashboard" refreshing={dashboard.refreshing} onRefresh={dashboard.refresh} />
      </header>
      {dashboard.hasErrors && <div className="mb-4">
        <ErrorBanner title="Data dashboard belum lengkap" message="Sebagian data pengajuan, jadwal, atau kapasitas dosen belum dapat dimuat."
          onRetry={dashboard.retry} retrying={dashboard.refreshing} />
      </div>}
      {!entered ? (
        <div role="status" aria-label="Memuat dashboard Kaprodi" className="motion-safe:animate-pulse">
          <KaprodiDashboardSkeleton />
        </div>
      ) : (
        <div className="page-entrance grid gap-4" aria-busy={dashboard.pending}>
          <KaprodiScheduleStrip period={dashboard.period} periodReady={dashboard.periodReady} stages={stages} />
          <KaprodiDashboardSummary stages={stages} />
          <KaprodiDashboardStages stages={stages} />
          <div className="grid items-stretch gap-4 @min-[900px]/kaprodi-dashboard:grid-cols-3">
            <ReviewerLoadPanel load={dashboard.reviewerLoad} loading={dashboard.capacityPending} />
            <SupervisorQuotaPanel quota={dashboard.quota} loading={dashboard.capacityPending} />
            <ExtensionStatusPanel stages={stages} />
          </div>
        </div>
      )}
    </div>
  );
}
