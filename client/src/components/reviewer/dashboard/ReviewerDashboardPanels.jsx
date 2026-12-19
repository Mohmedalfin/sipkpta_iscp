import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconCalendar, IconChevronRight, IconClipboardCheck, IconClock, IconDocumentText, IconEdit,
  IconUsers } from '../../common/Icons.jsx';
import ProgressBar from '../../common/ProgressBar.jsx';
import { formatQueueCount } from '../../../utils/adminDashboard.js';
import { formatShortDate } from '../../../utils/bimbinganFormat.js';
import { nearestDeadlineStage, pendingReviewTasks, reviewerInitials, sumReviewerStages } from '../../../utils/reviewerDashboard.js';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const panelClass = 'rounded-xl border border-line bg-white p-5';
const cardClass = 'min-w-0 rounded-xl border border-line p-4';
const QUEUE_SIZE = 6;

const PILL = {
  OPEN: { tone: 'bg-emerald-50 text-emerald-800', dot: 'bg-emerald-500', label: 'Dibuka' },
  URGENT: { tone: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500', label: 'Dibuka' },
  UPCOMING: { tone: 'bg-subtle text-secondary', dot: 'bg-slate-400', label: 'Belum dibuka' },
  CLOSED: { tone: 'bg-subtle text-secondary', dot: 'bg-slate-400', label: 'Ditutup' },
  INACTIVE: { tone: 'bg-subtle text-secondary', dot: 'bg-slate-400', label: 'Tidak aktif' },
  NONE: { tone: 'bg-subtle text-secondary', dot: 'bg-slate-400', label: 'Belum dijadwalkan' },
};

function PanelHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
      <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{children}
    </h2>
  );
}

function SchedulePill({ schedule }) {
  const { tone, dot, label } = PILL[schedule.state === 'OPEN' && schedule.urgent ? 'URGENT' : schedule.state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tone}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />{label}
    </span>
  );
}

function ScheduleSegment({ stage }) {
  const { schedule } = stage;
  const hasRange = Boolean(schedule.tanggalBuka);
  const range = hasRange ? `${formatShortDate(schedule.tanggalBuka)} – ${formatShortDate(schedule.tanggalTutup)}` : '—';
  const barTone = schedule.urgent ? 'bg-amber-500' : schedule.state === 'OPEN' ? 'bg-brand' : 'bg-slate-300';
  return (
    <li className="min-w-0 px-5 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink">{stage.code} <span className="font-normal text-muted">· {stage.name}</span></h3>
        <SchedulePill schedule={schedule} />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium tabular-nums text-ink">{range}</span>
        <span className={schedule.urgent ? 'font-semibold text-amber-700' : 'text-secondary'}>{schedule.label}</span>
      </div>
      <ProgressBar value={schedule.percent} max={100} label={`Kemajuan jadwal review ${stage.code}`}
        valueText={`${schedule.label}, ${range}`} className="mt-1.5 h-1.5" barClassName={barTone} />
    </li>
  );
}

/** Strip jadwal review proposal tiga tahap; pengingat batas waktu bagi Reviewer. */
export function ReviewerScheduleStrip({ stages }) {
  const scheduled = stages.filter((stage) => stage.schedule);
  return (
    <section aria-label="Jadwal review proposal" className="flex flex-wrap items-stretch rounded-xl border border-line bg-white">
      <div className="flex shrink-0 items-center gap-3 border-line px-5 py-3.5 max-lg:w-full max-lg:border-b lg:border-r">
        <IconCalendar className="size-4.5 shrink-0 text-brand" aria-hidden="true" />
        <div>
          <p className="text-xs font-medium text-secondary">Jadwal</p>
          <p className="text-base leading-tight font-bold text-ink">Review proposal</p>
        </div>
      </div>
      {scheduled.length === stages.length
        ? <ul className="grid min-w-0 flex-1 basis-[28rem] divide-line max-md:divide-y md:grid-cols-3 md:divide-x">
          {scheduled.map((stage) => <ScheduleSegment key={stage.code} stage={stage} />)}
        </ul>
        : <p className="flex-1 basis-[28rem] self-center px-5 py-3.5 text-sm text-secondary">Jadwal review proposal belum dapat ditampilkan.</p>}
    </section>
  );
}

export function ReviewerDashboardSummary({ stages }) {
  const breakdown = stages.map(({ code, total }) => `${code} ${formatQueueCount(total)}`).join(' · ');
  const metrics = [
    { title: 'Total ditugaskan', field: 'total', Icon: IconUsers, hint: breakdown },
    { title: 'Belum direview', field: 'belum', Icon: IconClock, hint: 'Perlu telaah Anda', warn: true },
    { title: 'Layak', field: 'layak', Icon: IconClipboardCheck, hint: 'Memenuhi syarat' },
    { title: 'Tidak layak', field: 'tidakLayak', Icon: IconEdit, hint: 'Menunggu revisi mahasiswa' },
  ];
  return (
    <section aria-label="Ringkasan review" className="grid gap-3 @min-[520px]/reviewer-dashboard:grid-cols-2 @min-[900px]/reviewer-dashboard:grid-cols-4">
      {metrics.map(({ title, field, Icon, hint, warn }) => {
        const value = sumReviewerStages(stages, field);
        return (
          <article key={title} className={cardClass + ' bg-white'}>
            <h2 className="flex items-center gap-2 text-xs font-medium text-secondary">
              <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{title}
            </h2>
            <p className="mt-2 text-[28px] leading-none font-bold tracking-tight text-ink tabular-nums">{formatQueueCount(value)}</p>
            <p className={`mt-1.5 text-xs ${warn && value ? 'text-amber-700' : 'text-muted'}`}>{value == null ? 'Data belum tersedia' : hint}</p>
          </article>
        );
      })}
    </section>
  );
}

export function ReviewerDashboardSkeleton() {
  return (
    <div className="grid gap-3" aria-hidden="true">
      <div className="h-20 rounded-xl bg-subtle" />
      <div className="grid gap-3 @min-[900px]/reviewer-dashboard:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 rounded-xl bg-subtle" />)}
      </div>
    </div>
  );
}

export function ReviewerDashboardFocus({ stages }) {
  const nearest = nearestDeadlineStage(stages);
  const pending = sumReviewerStages(stages, 'belum');
  const first = stages.find(({ belum }) => belum > 0);
  const target = nearest ?? first;
  return (
    <article className={cardClass + ' flex flex-col justify-center border-brand/20 bg-brand-soft'}>
      <h2 className="text-xs font-medium text-brand-pressed">Fokus hari ini</h2>
      <p className="mt-1 text-sm leading-snug font-semibold text-ink">
        {pending === 0 ? 'Tidak ada proposal yang menunggu review Anda.'
          : pending == null ? 'Lihat ringkasan untuk mengetahui proposal yang perlu direview.'
            : nearest ? `${pending} proposal belum direview. Batas terdekat: ${nearest.code}, ${formatShortDate(nearest.schedule.tanggalTutup)} (${nearest.schedule.label.toLowerCase()}).`
              : `${pending} proposal belum direview. Tidak ada jadwal review yang sedang dibuka.`}
      </p>
      {target && <Link to={target.path}
        className={`mt-1.5 inline-flex min-h-6 items-center gap-1.5 self-start rounded text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
        Mulai tinjau {target.code} <IconArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
      </Link>}
    </article>
  );
}

const formatTaskDate = (value) => value ? formatShortDate(value) : '—';

function TaskRow({ task }) {
  return (
    <li className="grid items-center gap-x-4 gap-y-2 px-5 py-3 @min-[760px]/reviewer-dashboard:grid-cols-[minmax(0,1.3fr)_3rem_minmax(0,1.6fr)_6rem_auto]">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-pressed">
          {reviewerInitials(task.nama)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{task.nama}</p>
          <p className="text-xs tabular-nums text-muted">{task.nim}</p>
        </div>
      </div>
      <span className="text-sm font-semibold text-ink">{task.stage}</span>
      <div className="min-w-0">
        <p className="truncate text-sm text-ink" title={task.judul ?? undefined}>{task.judul ?? 'Judul belum tersedia'}</p>
        {task.versi != null && <p className="text-xs text-muted">Proposal versi {task.versi}</p>}
      </div>
      <span className="text-xs tabular-nums text-secondary">{formatTaskDate(task.tanggal)}</span>
      <Link to={task.to} aria-label={`Tinjau proposal ${task.nama}`}
        className={`inline-flex items-center gap-1 justify-self-end rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-secondary hover:text-ink ${focusRing}`}>
        Tinjau <IconChevronRight className="size-3.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

/** Antrean proposal yang belum Anda review, lintas tahap, dengan tab tahap. */
export function ReviewerDashboardQueue({ stages }) {
  const [stageCode, setStageCode] = useState('');
  const scoped = stages.filter((stage) => !stageCode || stage.code === stageCode);
  const ready = scoped.every((stage) => stage.ready);
  const tasks = pendingReviewTasks(stages, stageCode);
  const tabs = [{ code: '', label: 'Semua', count: sumReviewerStages(stages, 'belum') },
    ...stages.map(({ code, belum }) => ({ code, label: code, count: belum ?? null }))];
  const target = (scoped.length === 1 ? scoped[0] : stages[0]);
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white" aria-label="Proposal menunggu review">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
        <PanelHeading icon={IconClock}>Proposal menunggu review Anda</PanelHeading>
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
      {!ready ? <p className="border-t border-line px-5 py-6 text-sm text-secondary">Daftar proposal belum dapat ditampilkan.</p>
        : tasks.length ? <ul className="divide-y divide-line border-t border-line">
          {tasks.slice(0, QUEUE_SIZE).map((task) => <TaskRow key={task.key} task={task} />)}
        </ul> : <p className="border-t border-line px-5 py-6 text-sm text-secondary">
          Tidak ada proposal yang menunggu review pada tampilan ini.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs">
        <span className="text-muted">
          {ready && tasks.length > QUEUE_SIZE ? `Menampilkan ${QUEUE_SIZE} dari ${tasks.length} proposal, terbaru lebih dulu.` : ''}
        </span>
        <Link to={target.path} className={`inline-flex items-center gap-1.5 rounded font-semibold text-brand-pressed hover:underline ${focusRing}`}>
          Lihat semua proposal {target.code}<IconArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function ProgressItem({ stage }) {
  const done = stage.dinilai;
  const ratio = Number.isInteger(done) && stage.total > 0;
  const summary = `${formatQueueCount(done)} dari ${formatQueueCount(stage.total)} dinilai`;
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <h3 className="font-semibold text-ink">{stage.code} <span className="font-normal text-muted">· {stage.name}</span></h3>
        <span className="tabular-nums text-secondary">{ratio || stage.total === 0 ? summary : 'Data belum tersedia'}</span>
      </div>
      <ProgressBar value={ratio ? done : 0} max={ratio ? stage.total : 1} label={`Progres review ${stage.code}`} valueText={summary}
        className="mt-1.5 h-1.5" barClassName="bg-emerald-500" />
    </li>
  );
}

export function ReviewerDashboardProgress({ stages }) {
  return (
    <section className={panelClass} aria-label="Progres review per tahap">
      <PanelHeading icon={IconDocumentText}>Progres review per tahap</PanelHeading>
      <ul className="mt-3 divide-y divide-line">{stages.map((stage) => <ProgressItem key={stage.code} stage={stage} />)}</ul>
    </section>
  );
}

const shortcuts = [
  { label: 'Review Proposal KP', to: '/reviewer/review-kp' },
  { label: 'Review Proposal ISCP', to: '/reviewer/review-iscp' },
  { label: 'Review Proposal TA', to: '/reviewer/review-ta' },
  { label: 'Riwayat Review', to: '/reviewer/riwayat' },
];

export function ReviewerDashboardShortcuts() {
  return (
    <section className={panelClass} aria-label="Akses cepat">
      <h2 className="text-sm font-semibold text-ink">Akses cepat</h2>
      <ul className="mt-2 divide-y divide-line">
        {shortcuts.map(({ label, to }) => (
          <li key={to}>
            <Link to={to} className={`group flex items-center justify-between gap-3 rounded py-2.5 text-sm font-medium text-ink ${focusRing}`}>
              {label}
              <IconChevronRight className="size-4 text-muted group-hover:text-ink" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
