import { Link } from 'react-router-dom';
import { IconChevronRight, IconClipboardCheck, IconClock, IconDocumentText } from '../../common/Icons.jsx';
import { APPLICATION_TYPE_LABEL, dashboardGuidancePath, dashboardGuidanceSessions,
  GUIDANCE_COMPLETION_LABELS } from '../../../utils/studentDashboard.js';
import { dashboardPanelClass } from './DashboardOverview.jsx';

function SessionProgress({ count, target }) {
  return (
    <div className="flex items-center gap-3">
      <div role="progressbar" aria-label="Progres sesi tervalidasi" aria-valuemin={0} aria-valuemax={target}
        aria-valuenow={Math.min(count, target)} aria-valuetext={`${count} dari ${target} sesi tervalidasi`}
        className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-subtle">
        <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(count / target, 1) * 100}%` }} />
      </div>
      <span className="shrink-0 text-xs font-medium text-secondary">{count} / {target} sesi</span>
    </div>
  );
}

function MetricCard({ title, icon: Icon, value, destination, pending, children }) {
  return (
    <article className={dashboardPanelClass + ' flex min-h-32 flex-col justify-between gap-3.5' +
      ' @min-[420px]/dashboard:last:col-span-2 @min-[660px]/dashboard:last:col-span-1'}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xs font-medium text-secondary">{title}</h2>
          <div className="mt-1 wrap-anywhere text-lg font-extrabold leading-tight tracking-tight text-ink"
            aria-busy={pending || undefined}>
            {pending ? <span className="block h-5 w-20 max-w-full rounded bg-subtle motion-safe:animate-pulse" /> : value ?? '—'}
          </div>
        </div>
        {destination && !pending && (
          <Link to={destination} aria-label={`Buka detail ${title.toLowerCase()}`}
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-subtle text-secondary hover:bg-brand-soft
              hover:text-brand-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <IconChevronRight aria-hidden="true" />
          </Link>
        )}
      </div>
      {children && <div className="text-xs leading-relaxed text-secondary">{children}</div>}
    </article>
  );
}

export default function DashboardMetrics({ dashboard }) {
  const { action, actionState, application, stage, guidance, guidanceId, progress, guidanceProof, rows, actionRefreshFailed } = dashboard;
  const { count, target } = dashboardGuidanceSessions(progress.data, guidanceProof.data);
  const row = rows.find((item) => item.stage === stage);
  const activeApplication = application?.id && !['DRAFT', 'TIDAK_ACC'].includes(application.status_pengajuan) ? application : null;
  const hasActive = action?.kind !== 'completed' && Boolean(guidanceId || activeApplication);
  const type = guidanceId ? row?.type : APPLICATION_TYPE_LABEL[activeApplication?.jenis_pengajuan];
  const ready = actionState === 'ready' && Boolean(action);
  const loading = actionState === 'loading';
  const sessionsPending = loading || Boolean(guidance && progress.isPending && count === null);
  const guidanceDestination = ready && guidanceId ? dashboardGuidancePath(stage, guidanceId) : null;
  const note = (text) => ready && !actionRefreshFailed ? text : 'Data belum tersedia';
  const completionStatus = guidanceProof.isError ? undefined : guidanceProof.data?.status;
  const statusSummary = guidance && ['SIAP_ACC', 'BELUM_MEMENUHI'].includes(completionStatus)
    ? GUIDANCE_COMPLETION_LABELS[completionStatus] : action?.description;

  return (
    <section aria-label="Ringkasan akademik"
      className="grid gap-3 @min-[420px]/dashboard:grid-cols-2 @min-[660px]/dashboard:grid-cols-3">
      <MetricCard title="Sesi Tervalidasi" icon={IconClipboardCheck} destination={guidanceDestination} pending={sessionsPending}
        value={ready && guidance && count !== null ? `${count} Sesi` : null}>
        {!sessionsPending && (ready && guidance && count !== null && target !== null
          ? <SessionProgress count={count} target={target} />
          : ready && guidance && count !== null ? 'Target sesi belum tersedia'
            : note(guidance ? 'Jumlah sesi belum tersedia' : 'Belum ada bimbingan aktif'))}
      </MetricCard>
      <MetricCard title="Pengajuan Aktif" icon={IconDocumentText} destination={ready && hasActive ? row?.to : null} pending={loading}
        value={ready && hasActive ? (type ? `${stage} (${type})` : stage) : null}>
        {!loading && (ready && hasActive && row?.status ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 font-semibold text-brand-pressed">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand" />{guidance ? 'Bimbingan aktif' : row.status}
          </span>
        ) : note('Belum ada pengajuan aktif'))}
      </MetricCard>
      <MetricCard title="Status Saat Ini" icon={IconClock}
        destination={ready && (!actionRefreshFailed || action.secondary) ? action.to : null} pending={loading}
        value={ready ? action.statusLabel ?? action.title : null}>
        {!loading && (ready ? statusSummary : note('Status belum tersedia'))}
      </MetricCard>
    </section>
  );
}
