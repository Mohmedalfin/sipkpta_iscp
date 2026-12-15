import { Link } from 'react-router-dom';
import { IconAcademicCap, IconArrowRight, IconCalendar, IconClipboardCheck, IconClock, IconDatabase,
  IconDocumentText, IconUsers } from '../../common/Icons.jsx';
import { DashboardHeading, dashboardPanelClass } from '../../common/WorkspaceUi.jsx';
import { formatDateTime, formatGuidancePeriod } from '../../../utils/bimbinganFormat.js';
import { adminQueueTotal, formatQueueCount, priorityAdminQueue } from '../../../utils/adminDashboard.js';

const scheduleLabels = {
  DIBUKA: 'Pendaftaran dibuka', BELUM_DIBUKA: 'Belum dibuka', DITUTUP: 'Pendaftaran ditutup', NONAKTIF: 'Jadwal nonaktif',
};
const settingsPath = '/admin-prodi/pengaturan-akademik';

const summaryGridClass = 'grid gap-3 @min-[520px]/admin-dashboard:grid-cols-2 @min-[900px]/admin-dashboard:grid-cols-[minmax(0,1.25fr)_repeat(3,minmax(0,1fr))]';
const summaryCardClass = 'min-w-0 rounded-2xl border border-line p-4 shadow-2xs';

function AdminDashboardWorkSummary({ period, allQueues, queues }) {
  const priority = priorityAdminQueue(allQueues);
  const total = adminQueueTotal(allQueues, 'perluDiperiksa');
  const decisions = adminQueueTotal(queues, 'siapPutusan');
  return (
    <article className={summaryCardClass + ' bg-brand-soft'}>
      <h2 className="text-sm font-bold text-ink">Ringkasan Pekerjaan</h2>
      <p className="mt-0.5 text-xs font-medium text-brand-pressed">
        {period ? formatGuidancePeriod(period) : 'Periode akademik belum dipilih'}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-secondary">
        {priority ? `${priority.code} memiliki ${priority.work} pekerjaan yang bisa ditangani.`
          : total === 0 && decisions === 0 ? 'Tidak ada pemeriksaan atau keputusan administratif yang menunggu.'
            : 'Lihat ringkasan untuk mengetahui pekerjaan yang tersedia.'}
      </p>
      {priority && <Link to={priority.to}
        className="mt-2 inline-flex min-h-6 items-center gap-1.5 rounded text-xs font-semibold text-brand-pressed hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        Buka antrean {priority.code} <IconArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
      </Link>}
    </article>
  );
}

export function AdminDashboardSummary({ period, personalQueue, allQueues, queues }) {
  const metrics = [
    { title: 'Data Diri Perlu Verifikasi', value: personalQueue.perluDiperiksa, Icon: IconUsers, iconClass: 'text-brand', description: 'Menunggu pemeriksaan data diri' },
    { title: 'Pengajuan Perlu Diperiksa', value: adminQueueTotal(queues, 'perluDiperiksa'), Icon: IconDocumentText, iconClass: 'text-muted', description: 'Pemeriksaan berkas atau nilai' },
    { title: 'Pengajuan Siap Diputuskan', value: adminQueueTotal(queues, 'siapPutusan'), Icon: IconClipboardCheck, iconClass: 'text-brand', description: 'Berkas dan nilai lengkap' },
  ];
  return (
    <section aria-label="Ringkasan pekerjaan dan antrean" className={summaryGridClass}>
      <AdminDashboardWorkSummary period={period} allQueues={allQueues} queues={queues} />
      {metrics.map(({ title, value, Icon, iconClass, description }) => (
        <article key={title} className={summaryCardClass + ' flex flex-col gap-4 bg-white'}>
          <div className="flex items-center justify-between gap-3">
            <span className={iconClass} aria-hidden="true">
              <Icon className="size-6" />
            </span>
            <p className="min-w-0 wrap-anywhere text-right text-2xl font-bold leading-8 tracking-tight text-ink tabular-nums">
              {formatQueueCount(value)}
            </p>
          </div>
          <div className="mt-auto">
            <h2 className="text-sm font-semibold leading-5 text-ink">{title}</h2>
            <p className="mt-1 text-xs leading-5 text-muted">{value == null ? 'Data belum tersedia' : description}</p>
          </div>
        </article>
      ))}
    </section>
  );
}

export function AdminDashboardSummarySkeleton() {
  return (
    <div className={summaryGridClass} aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 rounded-2xl bg-subtle" />)}
    </div>
  );
}

const queueColumns = [
  { key: 'perluDiperiksa', label: 'Perlu Diperiksa' },
  { key: 'perluPerbaikan', label: 'Menunggu Perbaikan' },
  { key: 'siapPutusan', label: 'Siap Diputuskan' },
];

export function AdminDashboardQueues({ allQueues }) {
  return (
    <section className={dashboardPanelClass} aria-label="Antrean verifikasi">
      <DashboardHeading icon={IconClipboardCheck}>Antrean Verifikasi</DashboardHeading>
      <div tabIndex={0} role="region" aria-label="Daftar antrean verifikasi"
        className="scrollbar-thin mt-3 overflow-x-auto rounded-lg border border-line focus-visible:outline-2 focus-visible:outline-brand">
        <table className="w-full min-w-max whitespace-nowrap text-left text-sm">
          <thead className="bg-brand-soft text-xs text-ink"><tr>
            <th scope="col" className="px-3 py-2.5">Antrean</th>
            {queueColumns.map(({ key, label }) => <th key={key} scope="col" className="px-3 py-2.5 text-right">{label}</th>)}
            <th scope="col" className="px-3 py-2.5"><span className="sr-only">Aksi</span></th>
          </tr></thead>
          <tbody className="divide-y divide-line">
            {allQueues.map((queue) => (
              <tr key={queue.code}>
                <th scope="row" className="px-3 py-2.5 font-semibold text-ink">{queue.code}</th>
                {queueColumns.map(({ key }) => <td key={key} className="px-3 py-2.5 text-right tabular-nums text-secondary">
                  {formatQueueCount(queue[key])}
                </td>)}
                <td className="px-3 py-2.5 text-right">
                  <Link to={queue.to} aria-label={`Buka antrean ${queue.code}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs font-semibold text-brand-pressed hover:bg-brand/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                    Buka antrean <IconArrowRight className="size-3" aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function AdminDashboardSchedules({ schedules, period, ready }) {
  return (
    <section className={dashboardPanelClass} aria-label="Jadwal dan tenggat">
      <DashboardHeading icon={IconCalendar}>Jadwal &amp; Tenggat</DashboardHeading>
      {!period || !ready ? <p className="mt-3 text-sm text-secondary">
        {period ? 'Jadwal belum dapat ditampilkan.' : 'Pilih periode untuk melihat jadwal.'}
      </p> : <ul className="mt-3 divide-y divide-line">
        {schedules.map(({ code, data }) => {
          const status = data?.status_jadwal;
          const date = status === 'BELUM_DIBUKA' ? data.tanggal_buka : status === 'DIBUKA' ? data.tanggal_tutup : null;
          return <li key={code} className="py-2.5 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <p className="text-sm font-semibold text-ink">Pengajuan {code}</p>
              <span className="text-xs font-medium text-brand-pressed">{scheduleLabels[status] ?? 'Jadwal belum ditetapkan'}</span>
            </div>
            {date && <p className="mt-1.5 flex items-start gap-1.5 text-xs text-secondary">
              <IconClock className="size-3.5 shrink-0" aria-hidden="true" />
              <time dateTime={date}>{status === 'DIBUKA' ? 'Tutup ' : 'Buka '}{formatDateTime(date)}</time>
            </p>}
          </li>;
        })}
      </ul>}
      <Link to={settingsPath} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-pressed hover:underline">
        Kelola jadwal <IconArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}

const shortcuts = [
  { label: 'Data Mahasiswa', to: '/admin-prodi/master/mahasiswa', Icon: IconUsers },
  { label: 'Data Dosen', to: '/admin-prodi/master/dosen', Icon: IconAcademicCap },
  { label: 'Manajemen Akun', to: '/admin-prodi/manajemen-akun', Icon: IconDatabase },
  { label: 'Persyaratan dan Fitur', to: settingsPath, Icon: IconCalendar },
];

export function AdminDashboardShortcuts() {
  return <section className={dashboardPanelClass} aria-label="Akses cepat">
    <DashboardHeading icon={IconArrowRight}>Akses Cepat</DashboardHeading>
    <ul className="mt-3 grid gap-2 @min-[420px]/admin-dashboard:grid-cols-2 @min-[850px]/admin-dashboard:grid-cols-4">
      {shortcuts.map(({ label, to, Icon }) => (
        <li key={to}><Link to={to} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-sm font-semibold text-ink hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          <Icon className="size-4 shrink-0 text-brand" aria-hidden="true" />{label}
        </Link></li>
      ))}
    </ul>
  </section>;
}
