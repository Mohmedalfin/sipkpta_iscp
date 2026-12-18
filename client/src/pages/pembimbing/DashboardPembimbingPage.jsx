import { useState } from 'react';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import RunningPeriodStrip from '../../components/common/RunningPeriodStrip.jsx';
import PageTitle from '../../components/common/PageTitle.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { PembimbingDashboardFocus, PembimbingDashboardRoster, PembimbingDashboardShortcuts, PembimbingDashboardSkeleton,
  PembimbingDashboardStages, PembimbingDashboardSummary } from '../../components/pembimbing/dashboard/PembimbingDashboardPanels.jsx';
import usePembimbingDashboard from '../../hooks/usePembimbingDashboard.js';

export default function DashboardPembimbingPage() {
  const dashboard = usePembimbingDashboard();
  const [entered, setEntered] = useState(false);
  if (!entered && !dashboard.pending) setEntered(true);
  const { stages } = dashboard;

  return (
    <div className="@container/pembimbing-dashboard mx-auto w-full max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <PageTitle>Dashboard Pembimbing</PageTitle>
          <p className="mt-1 text-sm text-secondary">Pantau mahasiswa bimbingan, sesi yang perlu divalidasi, dan kesiapan ACC tahap.</p>
        </div>
        <RefreshButton title="Segarkan dashboard" refreshing={dashboard.refreshing} onRefresh={dashboard.refresh} />
      </header>
      {dashboard.hasErrors && <div className="mb-4">
        <ErrorBanner title="Data dashboard belum lengkap" message="Sebagian data bimbingan belum dapat dimuat."
          onRetry={dashboard.retry} retrying={dashboard.refreshing} />
      </div>}
      {!entered ? (
        <div role="status" aria-label="Memuat dashboard Pembimbing" className="space-y-3 motion-safe:animate-pulse">
          <PembimbingDashboardSkeleton />
          <div className="h-52 rounded-xl bg-subtle" />
        </div>
      ) : (
        <div className="page-entrance grid gap-4" aria-busy={dashboard.pending}>
          <RunningPeriodStrip />
          <PembimbingDashboardSummary stages={stages} />
          <div className="grid items-start gap-4 @min-[900px]/pembimbing-dashboard:grid-cols-[minmax(0,1fr)_21rem]">
            <PembimbingDashboardRoster stages={stages} />
            <div className="grid content-start gap-4">
              <PembimbingDashboardFocus stages={stages} />
              <PembimbingDashboardStages stages={stages} />
              <PembimbingDashboardShortcuts />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
