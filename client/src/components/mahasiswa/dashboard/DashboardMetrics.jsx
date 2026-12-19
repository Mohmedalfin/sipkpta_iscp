import { Link } from 'react-router-dom';
import ProgressBar from '../../common/ProgressBar.jsx';
import { IconChevronRight, IconClipboardCheck, IconClock, IconDocumentText } from '../../common/Icons.jsx';
import { APPLICATION_TYPE_LABEL, dashboardGuidancePath, dashboardGuidanceSessions,
  STUDENT_STAGE_NAMES } from '../../../utils/studentDashboard.js';
import { dashboardPanelClass } from './DashboardOverview.jsx';

const NEEDS_ACTION_KINDS = ['identity', 'apply', 'schedule', 'revision'];

function StatusPill({ tone, children }) {
  const toneClass = tone === 'action' ? 'bg-amber-50 text-amber-800' : 'bg-brand-soft text-brand-pressed';
  const dotClass = tone === 'action' ? 'bg-amber-500' : 'bg-brand';
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold ${toneClass}`}>
      <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${dotClass}`} />
      <span className="min-w-0 wrap-break-word">{children}</span>
    </span>
  );
}

/** Anatomi seragam: header (ikon, label, slot chevron), baris nilai, lalu keterangan di dasar kartu. */
function MetricCard({ title, icon: Icon, destination, pending, value, empty, extra, hint }) {
  return (
    <article className={dashboardPanelClass + ' group flex min-h-36 flex-col gap-3' +
      ' @min-[420px]/dashboard:last:col-span-2 @min-[660px]/dashboard:last:col-span-1'}>
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon aria-hidden="true" className="size-6 shrink-0 text-brand" />
        <h2 className="min-w-0 flex-1 text-sm text-secondary">{title}</h2>
        {destination && !pending && (
          <Link to={destination} aria-label={`Buka detail ${title.toLowerCase()}`}
            className="-mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-secondary opacity-0 transition [@media(hover:none)]:opacity-100
              group-hover:opacity-100 hover:text-brand-pressed focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <IconChevronRight aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="flex min-h-8 min-w-0 flex-col justify-center gap-2" aria-busy={pending || undefined}>
        {pending ? <span className="block h-6 w-24 max-w-full rounded bg-subtle motion-safe:animate-pulse" /> : (
          <>
            {typeof value === 'string' || empty
              ? <p className={`wrap-break-word text-pretty leading-none ${empty
                ? 'text-base leading-tight text-secondary' : 'text-[28px] font-bold tabular-nums tracking-tight text-ink'}`}>{value}</p>
              : value}
            {extra}
          </>
        )}
      </div>
      {!pending && <p className="mt-auto text-xs leading-relaxed text-secondary">{hint}</p>}
    </article>
  );
}

export default function DashboardMetrics({ dashboard }) {
  const { action, actionState, application: activeSubmission, stage, guidance, guidanceId, progress, guidanceProof, rows, actionRefreshFailed } = dashboard;
  const { count, target } = dashboardGuidanceSessions(progress.data, guidanceProof.data);
  const row = rows.find((item) => item.stage === stage);
  const activeApplication = activeSubmission?.id && !['DRAFT', 'TIDAK_ACC'].includes(activeSubmission.status_pengajuan) ? activeSubmission : null;
  const hasActive = action?.kind !== 'completed' && Boolean(guidanceId || activeApplication);
  const type = guidanceId ? row?.type : APPLICATION_TYPE_LABEL[activeApplication?.jenis_pengajuan];
  const ready = actionState === 'ready' && Boolean(action);
  const loading = actionState === 'loading';
  const sessionsPending = loading || Boolean(guidance && progress.isPending && count === null);
  const guidanceDestination = ready && guidanceId ? dashboardGuidancePath(stage, guidanceId) : null;
  const unavailable = !ready || actionRefreshFailed;
  const noData = { value: 'Belum tersedia', empty: true, hint: 'Data belum tersedia' };
  const hasSessions = ready && guidance && count !== null;

  const sessions = unavailable ? noData : hasSessions
    ? {
      value: target !== null ? `${count} / ${target}` : String(count),
      hint: target !== null ? 'Sesi bimbingan tervalidasi' : 'Target sesi belum tersedia',
      extra: target !== null && (
        <ProgressBar value={count} max={target} label="Progres sesi tervalidasi"
          valueText={`${count} dari ${target} sesi tervalidasi`} className="h-1.5" />
      ),
    }
    : guidance ? { value: 'Belum tersedia', empty: true, hint: 'Jumlah sesi belum tersedia' }
      : { value: 'Belum dimulai', empty: true, hint: 'Belum ada bimbingan aktif' };

  const application = unavailable ? noData : hasActive
    ? {
      value: (
        <p className="flex items-baseline gap-2 leading-none">
          <span className="text-[28px] font-bold tracking-tight text-ink">{stage}</span>
          {type && <span className="text-lg font-semibold text-secondary">{type}</span>}
        </p>
      ),
      hint: guidance ? 'Bimbingan aktif' : row?.status ?? 'Pengajuan aktif',
    }
    : { value: 'Belum ada', empty: true, hint: 'Belum ada pengajuan aktif' };

  const status = unavailable ? noData : {
    value: <StatusPill tone={NEEDS_ACTION_KINDS.includes(action.kind) ? 'action' : 'info'}>
      {action.statusLabel ?? action.title}
    </StatusPill>,
    hint: `Tahap ${STUDENT_STAGE_NAMES[stage]}`,
  };

  return (
    <section aria-label="Ringkasan akademik"
      className="grid gap-3 @min-[420px]/dashboard:grid-cols-2 @min-[660px]/dashboard:grid-cols-3">
      <MetricCard title="Sesi Tervalidasi" icon={IconClipboardCheck} destination={guidanceDestination}
        pending={sessionsPending} {...sessions} />
      <MetricCard title="Pengajuan Aktif" icon={IconDocumentText} destination={ready && hasActive ? row?.to : null}
        pending={loading} {...application} />
      <MetricCard title="Status Saat Ini" icon={IconClock}
        destination={ready && (!actionRefreshFailed || action.secondary) ? action.to : null} pending={loading} {...status} />
    </section>
  );
}
