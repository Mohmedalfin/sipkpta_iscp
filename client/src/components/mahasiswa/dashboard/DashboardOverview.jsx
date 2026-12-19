import { Link } from 'react-router-dom';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { IconAcademicCap, IconArrowRight, IconCheck, IconDocumentText } from '../../common/Icons.jsx';
import { dashboardPanelClass, primaryClass, secondaryClass } from '../../common/WorkspaceUi.jsx';
import { dashboardNextSteps, STUDENT_STAGE_NAMES } from '../../../utils/studentDashboard.js';

export { dashboardPanelClass, DashboardHeading } from '../../common/WorkspaceUi.jsx';

function HeroIllustration() {
  return (
    <div aria-hidden="true" className="relative hidden size-24 shrink-0 place-items-center @min-[900px]/dashboard:grid">
      <div className="absolute bottom-2 size-20 rotate-45 -skew-12 rounded-2xl bg-brand/20 shadow-sm" />
      <div className="absolute bottom-6 size-16 rotate-45 -skew-12 rounded-2xl border border-white/80 bg-brand/30 shadow-sm" />
      <div className="absolute bottom-9 size-16 rotate-45 -skew-12 rounded-2xl border-2 border-white/85 bg-white/90 shadow-sm" />
      <IconAcademicCap className="absolute bottom-12 left-1/2 size-9 -translate-x-1/2 text-brand" />
    </div>
  );
}

export function DashboardHero({ dashboard }) {
  const { stage, action, actionState, actionRefreshFailed, retryAction, retrying, rows, guidance, progress, guidanceProof } = dashboard;
  const ready = actionState === 'ready' && action;
  const preparation = ready && ['identity', 'identity-wait', 'apply', 'schedule'].includes(action.kind);
  const eyebrow = action?.kind === 'completed' ? 'Tahap selesai' : preparation
    ? (stage === 'KP' ? 'Persiapan pengajuan' : 'Tahap berikutnya') : 'Tahap aktif';
  const detailPath = rows.find((row) => row.stage === stage)?.to;
  const steps = dashboardNextSteps(action, {
    guidance, progress: progress.isError ? null : progress.data, proof: guidanceProof.isError ? null : guidanceProof.data,
  });

  const remaining = steps.filter((step) => !step.done).length;

  return (
    <section aria-label="Ringkasan tahap akademik"
      className={dashboardPanelClass + ' grid min-h-0 items-center gap-4 border-brand/20 bg-linear-to-br from-brand-soft to-blue-200 !py-3.5' +
        ' @min-[760px]/dashboard:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] @min-[900px]/dashboard:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_auto]'}>
      {actionState === 'loading' ? (
        <div aria-label="Memuat tahap akademik" aria-busy="true" className="space-y-3 motion-safe:animate-pulse">
          <div className="h-4 w-28 rounded-full bg-brand/10" />
          <div className="h-7 w-52 max-w-full rounded bg-brand/10" />
          <div className="h-4 w-72 max-w-full rounded bg-brand/10" />
        </div>
      ) : ready ? (
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand-pressed">
            <span aria-hidden="true" className="size-2 rounded-full bg-brand" />{eyebrow}
          </p>
          <h2 className="mt-2 wrap-anywhere text-xl font-bold tracking-tight text-ink">
            {STUDENT_STAGE_NAMES[stage]}
          </h2>
          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-secondary">{action.description}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {action.to && (!actionRefreshFailed || action.secondary) && (
              <Link to={action.to} className={`gap-1.5 !px-3 !py-1.5 !text-xs ${action.secondary ? secondaryClass : primaryClass}`}>
                {action.label}<IconArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            )}
            {detailPath && detailPath !== action.to && (
              <Link to={detailPath} className={secondaryClass + ' gap-1.5 bg-white/65 !px-3 !py-1.5 !text-xs'}>
                <IconDocumentText className="size-3.5" aria-hidden="true" /> Lihat Detail {stage}
              </Link>
            )}
          </div>
          {actionRefreshFailed && <div className="mt-3">
            <ErrorBanner title="Status belum diperbarui" message="Informasi terakhir masih ditampilkan."
              onRetry={retryAction} retrying={retrying} />
          </div>}
        </div>
      ) : (
        <ErrorBanner title="Belum dapat memuat tahap akademik" message="Status dan tindakan belum dapat dipastikan."
          onRetry={actionState === 'error' ? retryAction : undefined} retrying={retrying} />
      )}

      {ready && (
        <div className="min-w-0 border-t border-brand/20 pt-3 @min-[760px]/dashboard:border-t-0
          @min-[760px]/dashboard:border-l @min-[760px]/dashboard:pt-0 @min-[760px]/dashboard:pl-5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold text-ink">Langkah Selanjutnya</h3>
            {remaining > 0 && <span className="shrink-0 text-xs text-secondary">{remaining} langkah tersisa</span>}
          </div>
          <ol className="mt-3 space-y-2.5">
            {steps.map(({ id, label, done }, index) => (
              <li key={id} className="flex items-start gap-2.5 text-sm leading-snug">
                <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-semibold ${done
                  ? 'bg-brand text-white' : 'border border-brand/40 bg-white/85 text-brand-pressed'}`}>
                  {done ? <IconCheck className="size-3" /> : index + 1}
                </span>
                {done && <span className="sr-only">Selesai. </span>}
                <span className={`min-w-0 wrap-break-word text-pretty pt-px ${done ? 'text-secondary' : 'font-medium text-ink'}`}>{label}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {ready && <HeroIllustration />}
    </section>
  );
}
