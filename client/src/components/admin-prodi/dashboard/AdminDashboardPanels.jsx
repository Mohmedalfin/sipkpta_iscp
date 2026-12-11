import { Link } from 'react-router-dom';
import { IconAcademicCap, IconArrowRight, IconCalendar, IconClipboardCheck, IconClock, IconDatabase,
  IconDocumentText, IconUsers } from '../../common/Icons.jsx';
import { DashboardHeading, dashboardPanelClass, primaryClass } from '../../common/WorkspaceUi.jsx';
import { formatDateTime, formatGuidancePeriod } from '../../../utils/bimbinganFormat.js';
import { adminQueueTotal, formatQueueCount, priorityAdminQueue } from '../../../utils/adminDashboard.js';

const scheduleLabels = {
  DIBUKA: 'Pendaftaran dibuka', BELUM_DIBUKA: 'Belum dibuka', DITUTUP: 'Pendaftaran ditutup', NONAKTIF: 'Jadwal nonaktif',
};
const settingsPath = '/admin-prodi/pengaturan-akademik';

export function AdminDashboardHero({ period, allQueues, queues }) {
  const priority = priorityAdminQueue(allQueues);
  const total = adminQueueTotal(allQueues, 'perluDiperiksa');
  const decisions = adminQueueTotal(queues, 'siapPutusan');
  return (
    <section aria-label="Ringkasan pekerjaan" className={dashboardPanelClass + ' flex items-center justify-between gap-6 border-brand/20 bg-linear-to-br from-brand-soft to-blue-100'}>
      <div className="min-w-0">
        <p className="inline-flex rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand-pressed">
          {period ? formatGuidancePeriod(period) : 'Periode akademik belum dipilih'}
        </p>
        <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink">Ringkasan Pekerjaan</h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-secondary">
          {priority ? `${priority.code} memiliki ${priority.work} pekerjaan yang bisa ditangani.`
            : total === 0 && decisions === 0 ? 'Tidak ada pemeriksaan atau keputusan administratif yang menunggu.'
              : 'Lihat ringkasan untuk mengetahui pekerjaan yang tersedia.'}
        </p>
        {priority && <Link to={priority.to} className={primaryClass + ' mt-4 gap-2'}>
          Buka antrean {priority.code} <IconArrowRight aria-hidden="true" />
        </Link>}
      </div>
      <span aria-hidden="true" className="hidden size-20 shrink-0 place-items-center rounded-3xl bg-white/70 text-brand @min-[550px]/admin-dashboard:grid">
        <IconClipboardCheck className="size-10" />
      </span>
    </section>
  );
}

export function AdminDashboardMetrics({ personalQueue, queues }) {
  const metrics = [
    { title: 'Data Diri Menunggu Verifikasi', value: personalQueue.perluDiperiksa, Icon: IconUsers, description: 'Cakupan program studi' },
    { title: 'Pengajuan Perlu Diperiksa', value: adminQueueTotal(queues, 'perluDiperiksa'), Icon: IconDocumentText, description: 'Berkas atau nilai pada pengajuan KP, ISCP, dan TA' },
    { title: 'Pengajuan Siap Diputuskan', value: adminQueueTotal(queues, 'siapPutusan'), Icon: IconClipboardCheck, description: 'Berkas dan nilai telah dinyatakan lengkap' },
  ];
  return <section aria-label="Ringkasan antrean" className="grid gap-3 @min-[640px]/admin-dashboard:grid-cols-3">
    {metrics.map(({ title, value, Icon, description }) => (
      <article key={title} className={dashboardPanelClass + ' flex min-h-32 flex-col justify-between gap-4 @min-[640px]/admin-dashboard:min-h-40'}>
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true">
            <Icon className="size-5" />
          </span>
          <div>
            <h2 className="text-xs font-medium leading-snug text-secondary">{title}</h2>
            <p className="mt-1.5 break-all text-3xl font-extrabold leading-none tracking-tight text-ink tabular-nums
              @min-[640px]/admin-dashboard:text-4xl">{formatQueueCount(value)}</p>
          </div>
        </div>
        <p className="text-xs text-secondary">{value == null ? 'Data belum tersedia' : description}</p>
      </article>
    ))}
  </section>;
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
      <ul className="mt-2 space-y-1 text-xs text-muted">
        <li>Antrean Data Diri mencakup seluruh Prodi. Antrean pengajuan mengikuti periode yang dipilih.</li>
        <li>Menunggu Perbaikan berarti hasil pemeriksaan meminta mahasiswa memperbaiki data, berkas, atau nilai. Satu pengajuan
          dapat tercatat di Perlu Diperiksa dan Menunggu Perbaikan sekaligus bila berkas dan nilainya berbeda status.</li>
        <li>Tanda — berarti kolom tidak berlaku untuk antrean tersebut atau datanya belum tersedia.</li>
      </ul>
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
