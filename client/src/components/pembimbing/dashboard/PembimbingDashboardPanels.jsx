import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconCalendarClock, IconChevronRight, IconClipboardCheck, IconClock, IconDocumentText, IconEdit,
  IconUsers } from '../../common/Icons.jsx';
import ProgressBar from '../../common/ProgressBar.jsx';
import { formatQueueCount } from '../../../utils/adminDashboard.js';
import { guidanceStageProgress, priorityGuidanceStage, STUDENT_STATUS, studentInitials,
  sumGuidanceStages } from '../../../utils/pembimbingDashboard.js';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const panelClass = 'rounded-xl border border-line bg-white p-5';
const summaryCardClass = 'min-w-0 rounded-xl border border-line p-4';
const TONE = {
  amber: 'bg-amber-50 text-amber-800', brand: 'bg-brand-soft text-brand-pressed',
  green: 'bg-emerald-50 text-emerald-800', gray: 'bg-subtle text-secondary',
};
const DOT = { amber: 'bg-amber-500', brand: 'bg-brand', green: 'bg-emerald-500', gray: 'bg-slate-400' };
const ROSTER_PAGE_SIZE = 8;

function StatusPill({ status }) {
  const { label, tone } = STUDENT_STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONE[tone]}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${DOT[tone]}`} />{label}
    </span>
  );
}

function PanelHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
      <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{children}
    </h2>
  );
}

export function PembimbingDashboardFocus({ stages }) {
  const priority = priorityGuidanceStage(stages);
  const pending = sumGuidanceStages(stages, 'menunggu');
  return (
    <article className={summaryCardClass + ' flex flex-col justify-center border-brand/20 bg-brand-soft'}>
      <h2 className="text-xs font-medium text-brand-pressed">Fokus hari ini</h2>
      <p className="mt-1 text-sm font-semibold leading-snug text-ink">
        {priority ? `${priority.code} memiliki ${priority.work} pekerjaan yang bisa ditangani.`
          : pending === 0 ? 'Tidak ada sesi bimbingan atau ACC tahap yang menunggu.'
            : 'Lihat ringkasan untuk mengetahui pekerjaan yang tersedia.'}
      </p>
      {priority && <Link to={priority.queuePath}
        className={`mt-1.5 inline-flex min-h-6 items-center gap-1.5 self-start rounded text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
        Buka antrean {priority.code} <IconArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
      </Link>}
    </article>
  );
}

export function PembimbingDashboardSummary({ stages }) {
  const breakdown = stages.map(({ code, total }) => `${code} ${formatQueueCount(total)}`).join(' · ');
  const metrics = [
    { title: 'Mahasiswa bimbingan', field: 'total', Icon: IconUsers, hint: breakdown },
    { title: 'Menunggu validasi', field: 'menunggu', Icon: IconClock, hint: 'Sesi dari semua tahap' },
    { title: 'Perlu perbaikan', field: 'perbaikan', Icon: IconEdit, hint: 'Menunggu revisi mahasiswa' },
    { title: 'Siap di-ACC', field: 'siapAcc', Icon: IconClipboardCheck, hint: 'Syarat bimbingan terpenuhi' },
  ];
  return (
    <section aria-label="Ringkasan bimbingan" className="grid gap-3 @min-[520px]/pembimbing-dashboard:grid-cols-2 @min-[900px]/pembimbing-dashboard:grid-cols-4">
      {metrics.map(({ title, field, Icon, hint }) => {
        const value = sumGuidanceStages(stages, field);
        return (
          <article key={title} className={summaryCardClass + ' bg-white'}>
            <h2 className="flex items-center gap-2 text-xs font-medium text-secondary">
              <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{title}
            </h2>
            <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-ink tabular-nums">{formatQueueCount(value)}</p>
            <p className="mt-1.5 text-xs text-muted">{value == null ? 'Data belum tersedia' : hint}</p>
          </article>
        );
      })}
    </section>
  );
}

export function PembimbingDashboardSkeleton() {
  return (
    <div className="grid gap-3 @min-[900px]/pembimbing-dashboard:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 rounded-xl bg-subtle" />)}
    </div>
  );
}

function StudentRow({ student }) {
  const { tervalidasi, minimal } = student;
  const summary = minimal == null ? `${tervalidasi} sesi tervalidasi` : `${tervalidasi} dari ${minimal} sesi tervalidasi`;
  return (
    <li className="grid items-center gap-x-4 gap-y-2 px-5 py-3.5 @min-[760px]/pembimbing-dashboard:grid-cols-[minmax(0,1.4fr)_3rem_minmax(0,1.2fr)_9.5rem_auto]">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-pressed">
          {studentInitials(student.nama)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{student.nama}</p>
          <p className="text-xs tabular-nums text-muted">{student.nim}</p>
        </div>
      </div>
      <span className="text-sm font-semibold text-ink">{student.stage}</span>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="text-secondary">Sesi tervalidasi</span>
          <span className="font-semibold tabular-nums text-ink">{minimal == null ? tervalidasi : `${tervalidasi}/${minimal}`}</span>
        </div>
        {minimal != null && <ProgressBar value={tervalidasi} max={minimal} label={`Progres bimbingan ${student.nama}`}
          valueText={summary} className="mt-1.5 h-1.5" />}
      </div>
      <div className="flex flex-col items-start gap-0.5">
        <StatusPill status={student.status} />
        {student.menunggu > 0 && <span className="pl-1 text-xs tabular-nums text-muted">{student.menunggu} sesi menunggu</span>}
      </div>
      <Link to={student.to} aria-label={`Buka detail bimbingan ${student.nama}`}
        className={`inline-flex items-center gap-1 justify-self-end rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-secondary hover:text-ink ${focusRing}`}>
        Buka <IconChevronRight className="size-3.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

const FILTERS = [
  { key: '', label: 'Semua', match: () => true },
  { key: 'MENUNGGU_VALIDASI', label: 'Menunggu validasi', match: (s) => s.status === 'MENUNGGU_VALIDASI' },
  { key: 'SIAP_ACC', label: 'Siap di-ACC', match: (s) => s.siapAcc },
];

/** Daftar mahasiswa bimbingan lintas tahap: tab tahap, filter status, dan progres sesi tervalidasi. */
export function PembimbingDashboardRoster({ stages }) {
  const [stageCode, setStageCode] = useState('');
  const [filterKey, setFilterKey] = useState('');
  const scoped = stages.filter((stage) => !stageCode || stage.code === stageCode);
  const students = scoped.flatMap((stage) => stage.students);
  const filter = FILTERS.find(({ key }) => key === filterKey);
  const rows = students.filter(filter.match).sort((a, b) =>
    STUDENT_STATUS[a.status].rank - STUDENT_STATUS[b.status].rank || b.menunggu - a.menunggu);
  const ready = scoped.every((stage) => stage.ready);
  const rosterPath = (scoped[0] ?? stages[0]).rosterPath;
  const tabs = [{ code: '', label: 'Semua', count: sumGuidanceStages(stages, 'total') },
    ...stages.map(({ code, total }) => ({ code, label: code, count: total ?? null }))];
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white" aria-label="Mahasiswa bimbingan">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <PanelHeading icon={IconUsers}>Mahasiswa bimbingan</PanelHeading>
        <div role="group" aria-label="Tahap" className="flex gap-1 rounded-lg bg-subtle p-1">
          {tabs.map(({ code, label, count }) => (
            <button key={code} type="button" aria-pressed={stageCode === code} onClick={() => setStageCode(code)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold tabular-nums ${focusRing} ${stageCode === code
                ? 'bg-brand text-white' : 'text-secondary hover:text-ink'}`}>
              {label}{count != null && ` ${count}`}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label="Status" className="flex flex-wrap gap-2 px-5 py-3">
        {FILTERS.map(({ key, label, match }) => {
          const count = students.filter(match).length;
          return (
            <button key={key} type="button" aria-pressed={filterKey === key} onClick={() => setFilterKey(key)}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums ${focusRing} ${filterKey === key
                ? 'border-brand/40 bg-brand-soft text-brand-pressed' : 'border-line text-secondary hover:text-ink'}`}>
              {label} {ready ? count : '—'}
            </button>
          );
        })}
      </div>
      {!ready ? <p className="border-t border-line px-5 py-6 text-sm text-secondary">Daftar mahasiswa belum dapat ditampilkan.</p>
        : rows.length ? <ul className="divide-y divide-line border-t border-line">
          {rows.slice(0, ROSTER_PAGE_SIZE).map((student) => <StudentRow key={student.key} student={student} />)}
        </ul> : <p className="border-t border-line px-5 py-6 text-sm text-secondary">Tidak ada mahasiswa pada tampilan ini.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs">
        <span className="text-muted">
          {ready && rows.length > ROSTER_PAGE_SIZE ? `Menampilkan ${ROSTER_PAGE_SIZE} dari ${rows.length} mahasiswa, prioritas teratas.` : ''}
        </span>
        <Link to={rosterPath} className={`inline-flex items-center gap-1.5 rounded font-semibold text-brand-pressed hover:underline ${focusRing}`}>
          Lihat semua mahasiswa {scoped.length === 1 ? scoped[0].code : stages[0].code}
          <IconArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function StageSummaryItem({ stage }) {
  const ratio = guidanceStageProgress(stage);
  const summary = `${formatQueueCount(stage.memenuhi)} dari ${formatQueueCount(stage.total)} mahasiswa memenuhi syarat`;
  const counts = [['Menunggu', stage.menunggu], ['Perbaikan', stage.perbaikan], ['Siap ACC', stage.siapAcc]];
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{stage.code} <span className="font-normal text-muted">· {stage.name}</span></h3>
        <Link to={stage.queuePath} className={`text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>Antrean</Link>
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-3">
        {counts.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-secondary">{label}</dt>
            <dd className={`order-first text-lg font-semibold tabular-nums ${value ? 'text-ink' : 'text-slate-300'}`}>{formatQueueCount(value)}</dd>
          </div>
        ))}
      </dl>
      {ratio === null ? <p className="mt-2 text-xs text-muted">{stage.total === 0 ? 'Belum ada mahasiswa bimbingan.' : 'Data belum tersedia.'}</p> : <>
        <p className="mt-2 text-xs text-secondary">{summary}</p>
        <ProgressBar value={stage.memenuhi} max={stage.total} label={`Kesiapan ${stage.code}`} valueText={summary} className="mt-1.5 h-1.5" />
      </>}
    </li>
  );
}

export function PembimbingDashboardStages({ stages }) {
  return (
    <section className={panelClass} aria-label="Ringkasan per tahap">
      <PanelHeading icon={IconDocumentText}>Ringkasan per tahap</PanelHeading>
      <ul className="mt-3 divide-y divide-line">{stages.map((stage) => <StageSummaryItem key={stage.code} stage={stage} />)}</ul>
    </section>
  );
}

const shortcuts = [
  { label: 'Validasi & ACC tahap', to: '/pembimbing/acc-penyelesaian', Icon: IconClipboardCheck },
  { label: 'Jadwal seminar', to: '/pembimbing/seminar', Icon: IconCalendarClock },
];

export function PembimbingDashboardShortcuts() {
  return (
    <section className={panelClass} aria-label="Akses cepat">
      <h2 className="text-sm font-semibold text-ink">Akses cepat</h2>
      <ul className="mt-3 divide-y divide-line">
        {shortcuts.map(({ label, to, Icon }) => (
          <li key={to}>
            <Link to={to} className={`group flex items-center gap-3 rounded py-2.5 text-sm font-medium text-ink ${focusRing}`}>
              <Icon className="size-4.5 shrink-0 text-secondary" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <IconChevronRight className="size-4 text-muted group-hover:text-ink" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
