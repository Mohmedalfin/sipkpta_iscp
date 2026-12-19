import { Link } from 'react-router-dom';
import { IconArrowRight, IconCalendar, IconClipboardCheck, IconClock, IconEdit, IconUsers } from '../../common/Icons.jsx';
import ProgressBar from '../../common/ProgressBar.jsx';
import { formatQueueCount } from '../../../utils/adminDashboard.js';
import { formatDateRange } from '../../../utils/bimbinganFormat.js';
import { periodTitle } from '../../../utils/academicPeriod.js';
import { extensionTotal, sumKaprodiStages } from '../../../utils/kaprodiDashboard.js';
import { focusRing } from './dashboardUi.jsx';

const cardClass = 'min-w-0 rounded-xl border border-line p-4';

function ScheduleLine({ label, schedule }) {
  const range = schedule?.tanggalBuka ? formatDateRange(schedule.tanggalBuka, schedule.tanggalTutup) : '—';
  return (
    <div>
      <dt className="text-xs font-medium text-secondary">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{range}</dd>
      <dd className={`text-xs ${schedule?.urgent ? 'font-semibold text-amber-700' : 'text-secondary'}`}>{schedule?.label ?? 'Data belum tersedia'}</dd>
    </div>
  );
}

/** Periode berjalan dan jadwal proses (review proposal dan disposisi pembimbing) per tahap pada periode itu. */
export function KaprodiScheduleStrip({ period, periodReady, stages }) {
  return (
    <section aria-label="Jadwal proses" className="flex flex-wrap items-stretch rounded-xl border border-line bg-white">
      <div className="flex shrink-0 items-center gap-3 border-line px-5 py-3.5 @max-[899px]/kaprodi-dashboard:w-full @max-[899px]/kaprodi-dashboard:border-b @min-[900px]/kaprodi-dashboard:border-r">
        <IconCalendar className="size-4.5 shrink-0 text-brand" aria-hidden="true" />
        <div>
          <p className="text-xs font-medium text-secondary">Periode akademik</p>
          <p className="text-base leading-tight font-bold text-ink">
            {period ? periodTitle(period) : periodReady ? 'Belum ada periode berjalan' : 'Memuat periode'}
          </p>
        </div>
      </div>
      <ul className="grid min-w-0 flex-1 basis-[28rem] divide-line @max-[759px]/kaprodi-dashboard:divide-y @min-[760px]/kaprodi-dashboard:grid-cols-3 @min-[760px]/kaprodi-dashboard:divide-x">
        {stages.map((stage) => (
          <li key={stage.code} className="min-w-0 px-5 py-3.5">
            <h3 className="text-sm font-bold text-ink">{stage.code} <span className="font-normal text-muted">· {stage.name}</span></h3>
            <dl className="mt-2 grid grid-cols-2 gap-3">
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
