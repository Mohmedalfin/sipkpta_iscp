import { useState } from 'react';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import PageTitle from '../../components/common/PageTitle.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { ReviewerDashboardFocus, ReviewerDashboardProgress, ReviewerDashboardQueue, ReviewerDashboardShortcuts,
  ReviewerDashboardSkeleton, ReviewerDashboardSummary, ReviewerScheduleStrip } from '../../components/reviewer/dashboard/ReviewerDashboardPanels.jsx';
import useReviewerDashboard from '../../hooks/useReviewerDashboard.js';

export default function DashboardReviewerPage() {
  const dashboard = useReviewerDashboard();
  const [entered, setEntered] = useState(false);
  if (!entered && !dashboard.pending) setEntered(true);
  const { stages } = dashboard;

  return (
    <div className="@container/reviewer-dashboard mx-auto w-full max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <PageTitle>Dashboard Reviewer</PageTitle>
          <p className="mt-1 text-sm text-secondary">Ringkasan penugasan, antrean telaah, dan jadwal review proposal.</p>
        </div>
        <RefreshButton title="Segarkan dashboard" refreshing={dashboard.refreshing} onRefresh={dashboard.refresh} />
      </header>
      {dashboard.hasErrors && <div className="mb-4">
        <ErrorBanner title="Data dashboard belum lengkap" message="Sebagian data review proposal belum dapat dimuat."
          onRetry={dashboard.retry} retrying={dashboard.refreshing} />
      </div>}
      {!entered ? (
        <div role="status" aria-label="Memuat dashboard Reviewer" className="motion-safe:animate-pulse">
          <ReviewerDashboardSkeleton />
        </div>
      ) : (
        <div className="page-entrance grid gap-4" aria-busy={dashboard.pending}>
          <ReviewerScheduleStrip stages={stages} />
          <ReviewerDashboardSummary stages={stages} />
          <div className="grid items-start gap-4 @min-[900px]/reviewer-dashboard:grid-cols-[minmax(0,1fr)_21rem]">
            <ReviewerDashboardQueue stages={stages} />
            <div className="grid content-start gap-4">
              <ReviewerDashboardFocus stages={stages} />
              <ReviewerDashboardProgress stages={stages} />
              <ReviewerDashboardShortcuts />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
