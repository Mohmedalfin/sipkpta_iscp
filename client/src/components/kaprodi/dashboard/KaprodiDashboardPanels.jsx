import { Link } from 'react-router-dom';
import { IconArrowRight, IconCalendar, IconClipboardCheck, IconClock, IconEdit, IconUsers } from '../../common/Icons.jsx';
import ProgressBar from '../../common/ProgressBar.jsx';
import { formatQueueCount } from '../../../utils/adminDashboard.js';
import { periodTitle } from '../../../utils/academicPeriod.js';
import { extensionTotal, sumKaprodiStages } from '../../../utils/kaprodiDashboard.js';
import { focusRing } from './dashboardUi.jsx';

const cardClass = 'min-w-0 rounded-xl border border-line p-4';
const scheduleTime = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta',
});

function ScheduleLine({ label, schedule }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-secondary">{label}</dt>
      <dd className="mt-0.5 flex flex-wrap gap-x-1 text-xs font-semibold tabular-nums text-ink">
        {schedule?.tanggalBuka && schedule?.tanggalTutup ? <>
          <time dateTime={schedule.tanggalBuka} className="whitespace-nowrap">{scheduleTime.format(new Date(schedule.tanggalBuka))} –</time>
          <time dateTime={schedule.tanggalTutup} className="whitespace-nowrap">{scheduleTime.format(new Date(schedule.tanggalTutup))} WIB</time>
        </> : '—'}
      </dd>
      <dd className={`text-xs ${schedule?.urgent ? 'font-semibold text-amber-700' : 'text-secondary'}`}>{schedule?.label ?? 'Data belum tersedia'}</dd>
      {schedule?.periodLabel && <dd className="mt-0.5 text-xs text-secondary">{schedule.periodLabel}</dd>}
    </div>
  );
}

/** Jadwal per tahap dengan label periode jika jadwal berasal dari semester berikutnya. */
export function KaprodiScheduleStrip({ period, periodReady, stages }) {
  return (
    <section aria-label="Jadwal proses" className="grid rounded-xl border border-line bg-white @min-[1150px]/kaprodi-dashboard:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex min-w-0 items-center gap-3 border-b border-line px-4 py-3.5 @min-[1150px]/kaprodi-dashboard:border-r @min-[1150px]/kaprodi-dashboard:border-b-0">
        <IconCalendar className="size-4.5 shrink-0 text-brand" aria-hidden="true" />
        <div>
          <p className="text-xs font-medium text-secondary">Periode akademik</p>
          <p className="text-base leading-tight font-bold text-ink">
            {period ? periodTitle(period) : periodReady ? 'Belum ada periode berjalan' : 'Memuat periode'}
          </p>
        </div>
      </div>
      <ul className="grid min-w-0 divide-line @max-[719px]/kaprodi-dashboard:divide-y @min-[720px]/kaprodi-dashboard:grid-cols-3 @min-[720px]/kaprodi-dashboard:divide-x">
        {stages.map((stage) => (
          <li key={stage.code} className="@container/stage-schedule min-w-0 px-4 py-3.5">
            <h3 className="text-sm font-bold text-ink">{stage.code} <span className="font-normal text-muted">· {stage.name}</span></h3>
            <dl className="mt-2 grid gap-3 @min-[350px]/stage-schedule:grid-cols-2">
              <ScheduleLine label="Review proposal" schedule={stage.reviewSchedule} />
              <ScheduleLine label="Disposisi pembimbing" schedule={stage.dispositionSchedule} />
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function KaprodiDashboardSummary({ stages }) {
  const ready = sumKaprodiStages(stages, (stage) => stage.lolosReview);
  const metrics = [
    { title: 'Total pengajuan', value: sumKaprodiStages(stages, (stage) => stage.total), Icon: IconUsers,
      hint: stages.map(({ code, total }) => `${code} ${formatQueueCount(total)}`).join(' · ') },
    { title: 'Belum ada reviewer', value: sumKaprodiStages(stages, (stage) => stage.belumReviewer), Icon: IconClock,
      hint: 'Menunggu penugasan', warn: true },
    { title: 'Pembimbing ditetapkan', value: sumKaprodiStages(stages, (stage) => stage.pembimbingDitetapkan), Icon: IconClipboardCheck,
      hint: ready == null ? '' : `dari ${ready} yang lolos review` },
    { title: 'Perpanjangan aktif', value: sumKaprodiStages(stages, extensionTotal), Icon: IconEdit,
      hint: (() => {
        const part = (pick) => formatQueueCount(sumKaprodiStages(stages, (stage) => stage.extension && pick(stage.extension)) ?? undefined);
        return `${part((e) => e.periksa)} diperiksa · ${part((e) => e.menunggu)} menunggu · ${part((e) => e.siap)} siap`;
      })() },
  ];
  return (
    <section aria-label="Ringkasan Kaprodi" className="grid gap-3 @min-[520px]/kaprodi-dashboard:grid-cols-2 @min-[900px]/kaprodi-dashboard:grid-cols-4">
      {metrics.map(({ title, value, Icon, hint, warn }) => (
        <article key={title} className={cardClass + ' bg-white'}>
          <h2 className="flex items-center gap-2 text-xs font-medium text-secondary">
            <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{title}
          </h2>
          <p className="mt-2 text-[28px] leading-none font-bold tracking-tight text-ink tabular-nums">{formatQueueCount(value ?? undefined)}</p>
          <p className={`mt-1.5 text-xs ${warn && value ? 'text-amber-700' : 'text-muted'}`}>{value == null ? 'Data belum tersedia' : hint}</p>
        </article>
      ))}
    </section>
  );
}

export function KaprodiDashboardSkeleton() {
  return (
    <div className="grid gap-3" aria-hidden="true">
      <div className="h-24 rounded-xl bg-subtle" />
      <div className="grid gap-3 @min-[900px]/kaprodi-dashboard:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 rounded-xl bg-subtle" />)}
      </div>
    </div>
  );
}

function PipelineStep({ label, done, of, stage, barClassName }) {
  const known = Number.isInteger(done) && Number.isInteger(of);
  const summary = known ? `${done} dari ${of}` : 'Data belum tersedia';
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-secondary">{label}</span>
        <span className="font-semibold tabular-nums text-ink">{summary}</span>
      </div>
      <ProgressBar value={known ? done : 0} max={known && of > 0 ? of : 1} label={`${label} ${stage}`} valueText={summary}
        className="mt-1.5 h-1.5" barClassName={barClassName} />
    </li>
  );
}

function StageCard({ stage }) {
  const extension = extensionTotal(stage);
  return (
    <section aria-label={`Pengajuan ${stage.code}`} className="flex flex-col rounded-xl border border-line bg-white p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">{stage.code} <span className="font-normal text-muted">· {stage.name}</span></h2>
        <span className="text-xs tabular-nums text-secondary">{formatQueueCount(stage.total)} pengajuan</span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        <PipelineStep label="Reviewer ditugaskan" done={stage.reviewerDitugaskan} of={stage.total} stage={stage.code} />
        <PipelineStep label="Review selesai" done={stage.reviewSelesai} of={stage.reviewerDitugaskan} stage={stage.code} />
        <PipelineStep label="Pembimbing ditetapkan" done={stage.pembimbingDitetapkan} of={stage.lolosReview} stage={stage.code}
          barClassName="bg-emerald-500" />
      </ul>
      <div className="mt-3 flex items-center justify-between rounded-lg bg-subtle px-3 py-2 text-xs">
        <span className="text-secondary">Perpanjangan</span>
        <span className="font-semibold text-ink">{extension == null ? 'Data belum tersedia' : `${extension} permohonan`}</span>
      </div>
      <Link to={stage.path.reviewer}
        className={`mt-3 inline-flex min-h-6 items-center gap-1.5 self-start rounded text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
        Buka {stage.code} <IconArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}

/** Perjalanan pengajuan tiap tahap: reviewer, review, lalu penetapan pembimbing. */
export function KaprodiDashboardStages({ stages }) {
  return (
    <section aria-label="Pengajuan per tahap" className="grid gap-4 @min-[900px]/kaprodi-dashboard:grid-cols-3">
      {stages.map((stage) => <StageCard key={stage.code} stage={stage} />)}
    </section>
  );
}
