import PageTitle from '../../components/common/PageTitle.jsx';
import { useState } from 'react';
import CustomSelect from '../../components/common/CustomSelect.jsx';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { IconCalendar } from '../../components/common/Icons.jsx';
import { AdminConfigurationPanel, AdminDashboardQueues, AdminDashboardShortcuts, AdminDashboardSummary,
  AdminDashboardSummarySkeleton, AdminDirectoryPanel, AdminScheduleStrip } from '../../components/admin-prodi/dashboard/AdminDashboardPanels.jsx';
import useAdminDashboard from '../../hooks/useAdminDashboard.js';
import { formatGuidancePeriod } from '../../utils/bimbinganFormat.js';

export default function DashboardAdminProdiPage() {
  const dashboard = useAdminDashboard();
  const [entered, setEntered] = useState(false);
  if (!entered && !dashboard.pending) setEntered(true);
  const { period, options, setSelection, allQueues } = dashboard;

  return (
    <div className="@container/admin-dashboard mx-auto w-full max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <PageTitle>Dashboard Admin Prodi</PageTitle>
          <p className="mt-1 text-sm text-secondary">Pantau antrean verifikasi, progres penyelesaian, dan jadwal pengajuan akademik.</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="admin-dashboard-period" className="sr-only">Periode Akademik</label>
          <CustomSelect id="admin-dashboard-period" value={period ? String(period.id) : ''}
            options={options.map((option) => ({ value: String(option.id), label: formatGuidancePeriod(option) }))}
            onChange={setSelection} disabled={!options.length} placeholder="Pilih periode akademik" icon={IconCalendar} />
          <RefreshButton title="Segarkan dashboard" refreshing={dashboard.refreshing} onRefresh={dashboard.refresh} />
        </div>
      </header>
      {dashboard.hasErrors && <div className="mb-4">
        <ErrorBanner title="Data dashboard belum lengkap" message="Sebagian antrean atau jadwal belum dapat dimuat."
          onRetry={dashboard.retry} retrying={dashboard.refreshing} />
      </div>}
      {!entered ? (
        <div role="status" aria-label="Memuat dashboard Admin Prodi" className="space-y-3 motion-safe:animate-pulse">
          <AdminDashboardSummarySkeleton />
          <div className="h-52 rounded-xl bg-subtle" />
        </div>
      ) : (
        <div className="page-entrance grid gap-4" aria-busy={dashboard.pending}>
          <AdminScheduleStrip views={dashboard.scheduleViews} ready={!dashboard.pending} />
          <AdminDashboardSummary allQueues={allQueues} students={dashboard.students} lecturers={dashboard.lecturers} />
          <div className="grid items-stretch gap-4 @min-[900px]/admin-dashboard:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <AdminDashboardQueues allQueues={allQueues} />
            <AdminDirectoryPanel students={dashboard.students} lecturers={dashboard.lecturers} />
          </div>
          <div className="grid items-stretch gap-4 @min-[700px]/admin-dashboard:grid-cols-2">
            <AdminConfigurationPanel checks={dashboard.checks} />
            <AdminDashboardShortcuts />
          </div>
        </div>
      )}
    </div>
  );
}
