import PageTitle from '../../components/common/PageTitle.jsx';
import { useState } from 'react';
import { DashboardAcademicSteps, DashboardApplications, DashboardGuidance } from '../../components/mahasiswa/dashboard/DashboardAcademicProgress.jsx';
import { DashboardActivity, DashboardQuickSummary, DashboardSchedule } from '../../components/mahasiswa/dashboard/DashboardDetails.jsx';
import { DashboardHero } from '../../components/mahasiswa/dashboard/DashboardOverview.jsx';
import DashboardMetrics from '../../components/mahasiswa/dashboard/DashboardMetrics.jsx';
import DashboardLoading from '../../components/mahasiswa/dashboard/DashboardLoading.jsx';
import useStudentDashboard from '../../hooks/useStudentDashboard.js';
import { formatGuidancePeriod } from '../../utils/bimbinganFormat.js';

export default function DashboardMahasiswaPage() {
  const dashboard = useStudentDashboard();
  const [entered, setEntered] = useState(false);
  // Keep the content mounted after the first reveal, even if a later update needs fresh data.
  if (!entered && !dashboard.initialDataPending) setEntered(true);
  const {
    stage, action, actionState, steps, schedule, guidance, progress, guidanceProof, activityFailed, activityPending, activities,
  } = dashboard;
  const completed = action?.kind === 'completed';
  const activePeriod = schedule?.period?.status_periode === 'AKTIF' ? schedule.period : null;
  return (
    <div className="@container/dashboard mx-auto w-full max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <PageTitle>Dashboard Mahasiswa</PageTitle>
          <p className="mt-1 text-sm text-secondary">Pantau progres akademik, bimbingan, dan pengajuan Anda di SIPKITA.</p>
        </div>
        {entered && activePeriod && <p className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-secondary">
          Periode Akademik · {formatGuidancePeriod(activePeriod)}
        </p>}
      </header>

      {!entered ? <DashboardLoading /> : <div className="page-entrance grid grid-cols-12 gap-3.5 @min-[900px]/dashboard:gap-4">
        <div className="col-span-12">
          <DashboardHero dashboard={dashboard} />
        </div>
        <div className="col-span-12">
          <DashboardMetrics dashboard={dashboard} />
        </div>
        <div className={`col-span-12 grid min-w-0 gap-3.5 @min-[900px]/dashboard:gap-4 ${completed
          ? '' : '@min-[840px]/dashboard:grid-cols-[minmax(0,1fr)_minmax(14rem,26%)]'}`}>
          <DashboardAcademicSteps steps={steps} loading={!stage && actionState === 'loading'} />
          {!completed && (
            <DashboardSchedule stage={stage} schedule={schedule} disposition={dashboard.dispositionSchedule}
              state={dashboard.scheduleState}
              onRetry={dashboard.retrySchedule} retrying={dashboard.scheduleRetrying} />
          )}
        </div>
        <div className="col-span-12 @min-[900px]/dashboard:col-span-6">
          <DashboardGuidance stage={stage} guidance={guidance} progress={progress} proof={guidanceProof} state={actionState} />
        </div>
        <div className="col-span-12 @min-[900px]/dashboard:col-span-6">
          <DashboardApplications rows={dashboard.rows} failedLists={dashboard.failedLists} />
        </div>
        <div className="col-span-12 grid gap-3.5 @min-[900px]/dashboard:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @min-[900px]/dashboard:gap-4">
          <DashboardActivity events={activities} pending={activityPending} failed={activityFailed} onRetry={dashboard.retryActivity} />
          <DashboardQuickSummary action={action} state={actionState} application={dashboard.application}
            proposalRevision={dashboard.proposalRevision} activeReviewAvailable={dashboard.activeReviewAvailable} />
        </div>
      </div>}
    </div>
  );
}
