import { useState } from 'react';
import CustomSelect from '../../components/common/CustomSelect.jsx';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { IconCalendar } from '../../components/common/Icons.jsx';
import { AdminDashboardHero, AdminDashboardMetrics, AdminDashboardQueues, AdminDashboardSchedules,
  AdminDashboardShortcuts } from '../../components/admin-prodi/dashboard/AdminDashboardPanels.jsx';
import AdminDashboardProgress from '../../components/admin-prodi/dashboard/AdminDashboardProgress.jsx';
import useAdminDashboard from '../../hooks/useAdminDashboard.js';
import { formatGuidancePeriod } from '../../utils/bimbinganFormat.js';

export default function DashboardAdminProdiPage() {
  const dashboard = useAdminDashboard();
  const [entered, setEntered] = useState(false);
  if (!entered && !dashboard.pending) setEntered(true);
  const { period, options, setSelection, queues, personalQueue, allQueues } = dashboard;

  return (
    <div className="@container/admin-dashboard mx-auto w-full max-w-screen-2xl">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Dashboard Admin Prodi</h1>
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
          <div className="h-40 rounded-2xl bg-subtle" />
          <div className="grid gap-3 @min-[640px]/admin-dashboard:grid-cols-3">
            <div className="h-32 rounded-2xl bg-subtle @min-[640px]/admin-dashboard:h-40" />
            <div className="h-32 rounded-2xl bg-subtle @min-[640px]/admin-dashboard:h-40" />
            <div className="h-32 rounded-2xl bg-subtle @min-[640px]/admin-dashboard:h-40" />
          </div>
          <div className="h-52 rounded-2xl bg-subtle" />
        </div>
      ) : (
        <div className="page-entrance grid gap-4" aria-busy={dashboard.pending}>
          <AdminDashboardHero period={period} allQueues={allQueues} queues={queues} />
          <AdminDashboardMetrics personalQueue={personalQueue} queues={queues} />
          <div className="grid gap-4 @min-[850px]/admin-dashboard:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <AdminDashboardQueues allQueues={allQueues} />
            <AdminDashboardSchedules schedules={dashboard.schedules} period={period} ready={dashboard.scheduleReady} />
          </div>
          <AdminDashboardProgress queues={allQueues} />
          <AdminDashboardShortcuts />
        </div>
      )}
    </div>
  );
}
