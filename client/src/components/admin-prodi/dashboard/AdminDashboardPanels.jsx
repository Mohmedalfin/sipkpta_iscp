import { Link } from 'react-router-dom';
import { IconAcademicCap, IconArrowRight, IconCalendar, IconCheckCircle, IconChevronRight, IconClipboardCheck,
  IconDatabase, IconExclamationTriangle, IconEdit, IconUsers } from '../../common/Icons.jsx';
import { formatDateRange } from '../../../utils/bimbinganFormat.js';
import { adminQueueSegments, adminQueueTotal, formatQueueCount, priorityAdminQueue } from '../../../utils/adminDashboard.js';
import { STUDENT_STAGE_NAMES } from '../../../utils/studentDashboard.js';

const settingsPath = '/admin-prodi/pengaturan-akademik';
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const cardClass = 'min-w-0 rounded-xl border border-line bg-white p-4';
/** Panel setinggi baris grid-nya; isinya mengisi ruang sehingga panel sejajar berakhir pada garis yang sama. */
const panelClass = 'flex h-full min-w-0 flex-col rounded-xl border border-line bg-white p-5';

function PanelHeading({ icon: Icon, children, hint }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{children}
      </h2>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function PanelLink({ to, children }) {
  return (
    <Link to={to} className={`mt-auto inline-flex min-h-6 items-center gap-1 self-start rounded pt-3 text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
      {children}<IconChevronRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

const SCHEDULE_PILL = {
  OPEN: 'bg-emerald-50 text-emerald-700', UPCOMING: 'bg-brand-soft text-brand-pressed',
  CLOSED: 'bg-subtle text-secondary', INACTIVE: 'bg-subtle text-secondary', NONE: 'bg-subtle text-secondary',
};
const SCHEDULE_PILL_TEXT = {
  OPEN: 'Dibuka', UPCOMING: 'Belum dibuka', CLOSED: 'Ditutup', INACTIVE: 'Nonaktif', NONE: 'Belum dijadwalkan',
};

/** Jadwal pengajuan reguler per tahap dalam satu strip tipis. */
export function AdminScheduleStrip({ views, ready }) {
  return (
    <section aria-label="Jadwal pengajuan reguler" className="grid rounded-xl border border-line bg-white @min-[1000px]/admin-dashboard:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3.5 @min-[1000px]/admin-dashboard:border-r @min-[1000px]/admin-dashboard:border-b-0">
        <IconCalendar className="size-4.5 shrink-0 text-brand" aria-hidden="true" />
        <div>
          <p className="text-xs font-medium text-secondary">Jadwal</p>
          <p className="text-base leading-tight font-bold text-ink">Pengajuan reguler</p>
        </div>
      </div>
      <ul className="grid min-w-0 divide-line @max-[719px]/admin-dashboard:divide-y @min-[720px]/admin-dashboard:grid-cols-3 @min-[720px]/admin-dashboard:divide-x">
        {views.map(({ code, schedule }) => (
          <li key={code} className="min-w-0 px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">{code}</h3>
              {schedule && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${SCHEDULE_PILL[schedule.state]}`}>
                {SCHEDULE_PILL_TEXT[schedule.state]}
              </span>}
            </div>
            <p className="mt-1 text-xs font-semibold tabular-nums text-ink">
              {schedule?.tanggalBuka ? formatDateRange(schedule.tanggalBuka, schedule.tanggalTutup) : '—'}
            </p>
            <p className={`text-xs ${schedule?.urgent ? 'font-semibold text-amber-700' : 'text-secondary'}`}>
              {schedule ? (schedule.state === 'OPEN' ? `Tutup · ${schedule.label.toLowerCase()}` : schedule.label)
                : ready ? 'Data belum tersedia' : 'Memuat jadwal'}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const summaryGridClass = 'grid gap-3 @min-[520px]/admin-dashboard:grid-cols-2 @min-[900px]/admin-dashboard:grid-cols-4';

export function AdminDashboardSummary({ allQueues, students, lecturers }) {
  const accounts = Number.isInteger(students?.aktif) && Number.isInteger(lecturers?.aktif) ? students.aktif + lecturers.aktif : undefined;
  const metrics = [
    { title: 'Perlu diperiksa', value: adminQueueTotal(allQueues, 'perluDiperiksa'), Icon: IconClipboardCheck,
      hint: allQueues.map(({ code, perluDiperiksa }) => `${code} ${formatQueueCount(perluDiperiksa)}`).join(' · ') },
    { title: 'Perlu perbaikan', value: adminQueueTotal(allQueues, 'perluPerbaikan'), Icon: IconEdit, hint: 'Menunggu perbaikan mahasiswa' },
    { title: 'Sudah selesai', value: adminQueueTotal(allQueues, 'selesai'), Icon: IconCheckCircle,
      hint: 'Data diri terverifikasi dan pengajuan ACC' },
    { title: 'Akun aktif', value: accounts, Icon: IconUsers,
      hint: accounts === undefined ? '' : `${students.aktif} mahasiswa · ${lecturers.aktif} dosen` },
  ];
  return (
    <section aria-label="Ringkasan pekerjaan dan antrean" className={summaryGridClass}>
      {metrics.map(({ title, value, Icon, hint }) => (
        <article key={title} className={cardClass}>
          <h2 className="flex items-center gap-2 text-xs font-medium text-secondary">
            <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{title}
          </h2>
          <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-ink tabular-nums wrap-anywhere">
            {formatQueueCount(value)}
          </p>
          <p className="mt-1.5 text-xs text-muted">{value == null ? 'Data belum tersedia' : hint}</p>
        </article>
      ))}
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

const SEGMENTS = [
  { key: 'perluDiperiksa', label: 'Perlu diperiksa', className: 'bg-amber-400' },
  { key: 'perluPerbaikan', label: 'Perlu perbaikan', className: 'bg-rose-400' },
  { key: 'selesai', label: 'Selesai', className: 'bg-emerald-500' },
];
const queueSubtitles = { 'Data Diri': 'Verifikasi identitas mahasiswa', ...STUDENT_STAGE_NAMES };

/** Satu bar bertumpuk: lebar tiap segmen sebanding dengan jumlahnya terhadap total antrean. */
function QueueBar({ queue }) {
  const segments = adminQueueSegments(queue);
  if (!segments) return <p className="text-xs text-muted">{queue.total === 0 ? queue.progress.emptyText : 'Data belum tersedia.'}</p>;
  const summary = SEGMENTS.map(({ key, label }) => `${label} ${segments[key]}`).join(', ');
  return (
    <div role="img" aria-label={`Komposisi antrean ${queue.code}: ${summary}`}
      className="flex h-2 overflow-hidden rounded-full bg-subtle">
      {SEGMENTS.map(({ key, className }) => segments[key] > 0 &&
        <span key={key} className={className} style={{ width: `${(segments[key] / segments.base) * 100}%` }} />)}
    </div>
  );
}

function QueueCaption({ queue }) {
  const { unit, doneLabel } = queue.progress;
  const ready = Number.isInteger(queue.siapPutusan) && queue.siapPutusan > 0 ? ` · ${queue.siapPutusan} siap diputuskan` : '';
  return (
    <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
      <span className="text-secondary">
        {formatQueueCount(queue.perluDiperiksa)} diperiksa · {formatQueueCount(queue.perluPerbaikan)} perbaikan{ready}
      </span>
      <span className="text-muted tabular-nums">
        {formatQueueCount(queue.selesai)} dari {formatQueueCount(queue.total)} {unit} {doneLabel}
      </span>
    </div>
  );
}

/** Antrean verifikasi: komposisi status per antrean dan tautan ke halaman kerjanya. */
export function AdminDashboardQueues({ allQueues }) {
  const priorityCode = priorityAdminQueue(allQueues)?.code;
  return (
    <section className={panelClass + ' !p-0'} aria-label="Antrean verifikasi">
      <div className="px-5 pt-5"><PanelHeading icon={IconClipboardCheck} hint="Komposisi status per antrean">Antrean verifikasi</PanelHeading></div>
      <ul className="mt-3 flex flex-1 flex-col divide-y divide-line border-t border-line">
        {allQueues.map((queue) => (
          <li key={queue.code} className="grid flex-1 items-center gap-x-5 gap-y-2 px-5 py-3.5
            @min-[700px]/admin-dashboard:grid-cols-[8.5rem_minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-ink">
                {queue.code}
                {queue.code === priorityCode && <span className="ml-2 rounded bg-brand-soft px-1.5 py-px align-middle text-[10px] font-semibold text-brand-pressed">Prioritas</span>}
              </h3>
              <p className="mt-0.5 text-xs text-muted">{queueSubtitles[queue.code]}</p>
            </div>
            <div className="min-w-0"><QueueBar queue={queue} /><QueueCaption queue={queue} /></div>
            <Link to={queue.to} aria-label={`Buka antrean ${queue.code}`}
              className={`inline-flex items-center gap-1 rounded text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
              Buka antrean <IconArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-5 py-3 text-xs text-secondary" aria-label="Keterangan warna">
        {SEGMENTS.map(({ key, label, className }) => (
          <li key={key} className="flex items-center gap-1.5"><span aria-hidden="true" className={`size-2 rounded-full ${className}`} />{label}</li>
        ))}
      </ul>
    </section>
  );
}

function DirectoryBlock({ title, Icon, summary, parts }) {
  const total = summary?.total;
  return (
    <div className="flex flex-1 flex-col justify-center">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-medium text-secondary">
          <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{title}
        </h3>
        <p className="text-2xl font-bold leading-none text-ink tabular-nums">{formatQueueCount(total)}</p>
      </div>
      {total > 0 && <div role="img" className="mt-3 flex h-2 overflow-hidden rounded-full bg-subtle"
        aria-label={parts.map(({ label, key }) => `${label} ${summary[key] ?? 0}`).join(', ')}>
        {parts.map(({ key, className }) => (summary[key] ?? 0) > 0 &&
          <span key={key} className={className} style={{ width: `${(summary[key] / total) * 100}%` }} />)}
      </div>}
      <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-secondary">
        {summary ? parts.map(({ key, label }) => <span key={key}>{summary[key] ?? 0} {label}</span>) : 'Data belum tersedia'}
      </p>
    </div>
  );
}

const STUDENT_PARTS = [
  { key: 'aktif', label: 'aktif', className: 'bg-brand' }, { key: 'nonaktif', label: 'nonaktif', className: 'bg-slate-300' }];
const LECTURER_PARTS = [
  { key: 'aktif', label: 'aktif', className: 'bg-brand' }, { key: 'homebase', label: 'homebase', className: 'bg-sky-300' },
  { key: 'nonaktif', label: 'nonaktif', className: 'bg-slate-300' }];

export function AdminDirectoryPanel({ students, lecturers }) {
  return (
    <section className={panelClass} aria-label="Data induk">
      <PanelHeading icon={IconDatabase}>Data induk</PanelHeading>
      <div className="mt-4 flex flex-1 flex-col divide-y divide-line [&>div]:py-4 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0">
        <DirectoryBlock title="Mahasiswa" Icon={IconUsers} summary={students} parts={STUDENT_PARTS} />
        <DirectoryBlock title="Dosen" Icon={IconAcademicCap} summary={lecturers} parts={LECTURER_PARTS} />
      </div>
    </section>
  );
}

/** Kesiapan konfigurasi akademik; hanya memuat pemeriksaan faktual dari data pengaturan. */
export function AdminConfigurationPanel({ checks }) {
  const incomplete = checks.filter(({ ok }) => ok === false).length;
  return (
    <section className={panelClass} aria-label="Kesiapan konfigurasi">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <IconClipboardCheck className="size-4.5 shrink-0 text-brand" aria-hidden="true" />Kesiapan konfigurasi
        </h2>
        {incomplete > 0 && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">{incomplete} perlu dilengkapi</span>}
      </div>
      <ul className="mt-3 flex flex-1 flex-col divide-y divide-line">
        {checks.map(({ key, label, ok, detail }) => (
          <li key={key} className="flex flex-1 items-center gap-3 py-2.5">
            {ok === false ? <IconExclamationTriangle className="size-4.5 shrink-0 text-amber-600" aria-hidden="true" />
              : <IconCheckCircle className={`size-4.5 shrink-0 ${ok ? 'text-emerald-600' : 'text-slate-300'}`} aria-hidden="true" />}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-ink">{label}</span>
              <span className={`block text-xs ${ok === false ? 'text-amber-700' : 'text-muted'}`}>{detail ?? 'Data belum tersedia'}</span>
            </span>
          </li>
        ))}
      </ul>
      <PanelLink to={settingsPath}>Kelola pengaturan akademik</PanelLink>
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
    <ul className="mt-3 flex flex-1 flex-col divide-y divide-line">
      {shortcuts.map(({ label, to, Icon }) => (
        <li key={to} className="flex flex-1">
          <Link to={to} className={`group flex flex-1 items-center gap-3 rounded py-2.5 text-sm font-medium text-ink ${focusRing}`}>
            <Icon className="size-4.5 shrink-0 text-secondary" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            <IconChevronRight className="size-4 text-muted group-hover:text-ink" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  </section>;
}
