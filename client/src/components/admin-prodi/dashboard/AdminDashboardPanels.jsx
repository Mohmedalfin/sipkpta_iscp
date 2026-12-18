import { Link } from 'react-router-dom';
import { IconAcademicCap, IconArrowRight, IconCalendar, IconChartBar, IconChevronRight, IconClipboardCheck, IconClock,
  IconDatabase, IconDocumentText, IconUsers } from '../../common/Icons.jsx';
import ProgressBar from '../../common/ProgressBar.jsx';
import { formatDateTime, formatGuidancePeriod } from '../../../utils/bimbinganFormat.js';
import { adminQueueProgress, adminQueueTotal, formatQueueCount, priorityAdminQueue } from '../../../utils/adminDashboard.js';
import { STUDENT_STAGE_NAMES } from '../../../utils/studentDashboard.js';

const scheduleLabels = {
  DIBUKA: 'Pendaftaran dibuka', BELUM_DIBUKA: 'Belum dibuka', DITUTUP: 'Pendaftaran ditutup', NONAKTIF: 'Jadwal nonaktif',
};
const settingsPath = '/admin-prodi/pengaturan-akademik';

const summaryGridClass = 'grid gap-3 @min-[520px]/admin-dashboard:grid-cols-2 @min-[900px]/admin-dashboard:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.25fr)]';
const summaryCardClass = 'min-w-0 rounded-xl border border-line p-4';
const panelClass = 'rounded-xl border border-line bg-white p-5';
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

function PanelHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
      <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{children}
    </h2>
  );
}

function AdminDashboardWorkSummary({ period, allQueues, queues }) {
  const priority = priorityAdminQueue(allQueues);
  const total = adminQueueTotal(allQueues, 'perluDiperiksa');
  const decisions = adminQueueTotal(queues, 'siapPutusan');
  return (
    <article className={summaryCardClass + ' flex flex-col justify-center border-brand/20 bg-brand-soft'}>
      <h2 className="text-xs font-medium text-brand-pressed">Fokus hari ini</h2>
      <p className="mt-1 text-sm font-semibold leading-snug text-ink">
        {priority ? `${priority.code} memiliki ${priority.work} pekerjaan yang bisa ditangani.`
          : total === 0 && decisions === 0 ? 'Tidak ada pemeriksaan atau keputusan administratif yang menunggu.'
            : 'Lihat ringkasan untuk mengetahui pekerjaan yang tersedia.'}
      </p>
      {priority ? <Link to={priority.to}
        className={`mt-1.5 inline-flex min-h-6 items-center gap-1.5 self-start rounded text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
        Buka antrean {priority.code} <IconArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
      </Link> : <p className="mt-1.5 text-xs text-brand-pressed">
        {period ? formatGuidancePeriod(period) : 'Periode akademik belum dipilih'}
      </p>}
    </article>
  );
}

export function AdminDashboardSummary({ period, personalQueue, allQueues, queues }) {
  const metrics = [
    { title: 'Data diri perlu verifikasi', value: personalQueue.perluDiperiksa, Icon: IconUsers, description: 'Menunggu pemeriksaan' },
    { title: 'Pengajuan perlu diperiksa', value: adminQueueTotal(queues, 'perluDiperiksa'), Icon: IconDocumentText, description: 'Berkas atau nilai' },
    { title: 'Pengajuan siap diputuskan', value: adminQueueTotal(queues, 'siapPutusan'), Icon: IconClipboardCheck, description: 'Berkas dan nilai lengkap' },
  ];
  return (
    <section aria-label="Ringkasan pekerjaan dan antrean" className={summaryGridClass}>
      {metrics.map(({ title, value, Icon, description }) => (
        <article key={title} className={summaryCardClass + ' bg-white'}>
          <h2 className="flex items-center gap-2 text-xs font-medium text-secondary">
            <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{title}
          </h2>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-ink tabular-nums wrap-anywhere">
            {formatQueueCount(value)}
          </p>
          <p className="mt-1.5 text-xs text-muted">{value == null ? 'Data belum tersedia' : description}</p>
        </article>
      ))}
      <AdminDashboardWorkSummary period={period} allQueues={allQueues} queues={queues} />
    </section>
  );
}

export function AdminDashboardSummarySkeleton() {
  return (
    <div className={summaryGridClass} aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 rounded-xl bg-subtle" />)}
    </div>
  );
}

const queueColumns = [
  { key: 'perluDiperiksa', label: 'Perlu diperiksa' },
  { key: 'perluPerbaikan', label: 'Menunggu perbaikan' },
  { key: 'siapPutusan', label: 'Siap diputuskan' },
];
const queueSubtitles = { 'Data Diri': 'Verifikasi identitas mahasiswa', ...STUDENT_STAGE_NAMES };

function QueueCount({ label, value }) {
  const active = Number.isInteger(value) && value > 0;
  return (
    <div className="flex flex-col justify-start">
      <dt className="text-xs leading-tight text-secondary">{label}</dt>
      <dd className={`order-first text-xl font-semibold tabular-nums ${value == null || active ? 'text-ink' : 'text-slate-300'}`}>
        {formatQueueCount(value)}
      </dd>
    </div>
  );
}

function QueueProgress({ queue }) {
  const { unit, doneLabel, emptyText } = queue.progress;
  const ratio = adminQueueProgress(queue);
  if (ratio === null) return <p className="text-xs text-muted">{queue.total === 0 ? emptyText : 'Data belum tersedia.'}</p>;
  const summary = `${formatQueueCount(queue.selesai)} dari ${formatQueueCount(queue.total)} ${unit} ${doneLabel}`;
  return (
    <>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-secondary">{summary}</span>
        <span className="font-semibold tabular-nums text-ink">{Math.round(ratio * 100)}%</span>
      </div>
      <ProgressBar value={queue.selesai} max={queue.total} label={`Progres ${queue.code}`} valueText={summary} className="mt-1.5 h-1.5" />
    </>
  );
}

/** Antrean per tahap: jumlah pekerjaan, progres penyelesaian, dan tautan ke antrean dalam satu baris. */
export function AdminDashboardQueues({ allQueues }) {
  const priorityCode = priorityAdminQueue(allQueues)?.code;
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white" aria-label="Antrean kerja">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pt-5">
        <PanelHeading icon={IconChartBar}>Antrean kerja</PanelHeading>
        <p className="text-xs text-muted">Perlu diperiksa, menunggu perbaikan, dan progres per tahap</p>
      </div>
      <ul className="mt-3 divide-y divide-line border-t border-line">
        {allQueues.map((queue) => {
          const priority = queue.code === priorityCode;
          return (
            <li key={queue.code} className="grid items-center gap-x-5 gap-y-3 px-5 py-4
              @min-[860px]/admin-dashboard:grid-cols-[9rem_minmax(0,19rem)_minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-ink">
                  {queue.code}
                  {priority && <span className="ml-2 rounded bg-brand-soft px-1.5 py-px align-middle text-[10px] font-semibold text-brand-pressed">Prioritas</span>}
                </h3>
                <p className="mt-0.5 text-xs text-muted">{queueSubtitles[queue.code]}</p>
              </div>
              <dl className="grid grid-cols-3 gap-4">
                {queueColumns.map(({ key, label }) => <QueueCount key={key} label={label} value={queue[key]} />)}
              </dl>
              <div className="min-w-0"><QueueProgress queue={queue} /></div>
              <div className="@min-[860px]/admin-dashboard:text-right">
                <Link to={queue.to} aria-label={`Buka antrean ${queue.code}`}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${focusRing} ${priority
                    ? 'bg-brand text-white hover:bg-brand-pressed' : 'border border-line bg-white text-secondary hover:text-ink'}`}>
                  Buka antrean <IconArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line px-5 py-3 text-xs text-muted">
        Progres Data Diri mencakup seluruh Prodi. Progres pengajuan dihitung dari pengajuan yang masuk pada periode yang dipilih.
      </p>
    </section>
  );
}

export function AdminDashboardSchedules({ schedules, period, ready }) {
  return (
    <section className={panelClass} aria-label="Jadwal dan tenggat">
      <PanelHeading icon={IconCalendar}>Jadwal &amp; tenggat</PanelHeading>
      {!period || !ready ? <p className="mt-3 text-sm text-secondary">
        {period ? 'Jadwal belum dapat ditampilkan.' : 'Pilih periode untuk melihat jadwal.'}
      </p> : <ul className="relative mt-4 before:absolute before:top-2 before:bottom-2 before:left-[4px] before:w-px before:bg-line">
        {schedules.map(({ code, data }) => {
          const status = data?.status_jadwal;
          const date = status === 'BELUM_DIBUKA' ? data.tanggal_buka : status === 'DIBUKA' ? data.tanggal_tutup : null;
          return <li key={code} className="relative pb-4 pl-6 last:pb-0">
            <span aria-hidden="true" className={`absolute top-1.5 left-0 size-2.5 rounded-full ${status === 'DIBUKA' ? 'bg-brand' : 'bg-slate-300'}`} />
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <p className="text-sm font-semibold text-ink">Pengajuan {code}</p>
              <span className="text-xs font-medium text-secondary">{scheduleLabels[status] ?? 'Jadwal belum ditetapkan'}</span>
            </div>
            {date && <p className="mt-0.5 flex items-start gap-1.5 text-xs text-muted">
              <IconClock className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              <time dateTime={date}>{status === 'DIBUKA' ? 'Tutup ' : 'Buka '}{formatDateTime(date)}</time>
            </p>}
          </li>;
        })}
      </ul>}
      <Link to={settingsPath} className={`mt-4 inline-flex items-center gap-1.5 rounded text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
        Kelola jadwal <IconArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}

const shortcuts = [
  { label: 'Data mahasiswa', to: '/admin-prodi/master/mahasiswa', Icon: IconUsers },
  { label: 'Data dosen', to: '/admin-prodi/master/dosen', Icon: IconAcademicCap },
  { label: 'Manajemen akun', to: '/admin-prodi/manajemen-akun', Icon: IconDatabase },
  { label: 'Persyaratan dan fitur', to: settingsPath, Icon: IconCalendar },
];

export function AdminDashboardShortcuts() {
  return <section className={panelClass} aria-label="Akses cepat">
    <h2 className="text-sm font-semibold text-ink">Akses cepat</h2>
    <ul className="mt-3 divide-y divide-line">
      {shortcuts.map(({ label, to, Icon }) => (
        <li key={to} className="first:pt-0 last:pb-0">
          <Link to={to} className={`group flex items-center gap-3 rounded py-2.5 text-sm font-medium text-ink ${focusRing}`}>
            <Icon className="size-4.5 shrink-0 text-secondary" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            <IconChevronRight className="size-4 text-muted group-hover:text-ink" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  </section>;
}
