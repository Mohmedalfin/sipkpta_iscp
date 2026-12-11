import { Link } from 'react-router-dom';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { IconAcademicCap, IconArrowRight, IconCheck, IconDocumentText } from '../../common/Icons.jsx';
import { panelClass, primaryClass, secondaryClass } from '../../common/WorkspaceUi.jsx';
import { dashboardNextSteps, STUDENT_STAGE_NAMES } from '../../../utils/studentDashboard.js';

export const dashboardPanelClass = panelClass + ' h-full min-w-0 shadow-2xs';

export function DashboardHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-2.5 text-base font-bold tracking-tight text-ink">
      <Icon className="size-5 shrink-0 text-brand" aria-hidden="true" />
      {children}
    </h2>
  );
}

function HeroIllustration() {
  return (
    <div aria-hidden="true" className="relative hidden size-32 shrink-0 place-items-center @min-[1030px]/dashboard:grid">
      <div className="absolute bottom-2 size-24 rotate-45 -skew-12 rounded-2xl bg-brand/20 shadow-sm" />
      <div className="absolute bottom-7 size-20 rotate-45 -skew-12 rounded-2xl border border-white/80 bg-brand/30 shadow-sm" />
      <div className="absolute bottom-11 size-20 rotate-45 -skew-12 rounded-2xl border-2 border-white/85 bg-white/90 shadow-sm" />
      <IconAcademicCap className="absolute bottom-15 left-1/2 size-11 -translate-x-1/2 text-brand" />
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

  return (
    <section aria-label="Ringkasan tahap akademik"
      className={dashboardPanelClass + ' grid min-h-48 items-center gap-5 border-brand/20 bg-linear-to-br from-brand-soft to-blue-200' +
        ' @min-[760px]/dashboard:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] @min-[1030px]/dashboard:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_auto]'}>
      {actionState === 'loading' ? (
        <div aria-label="Memuat tahap akademik" aria-busy="true" className="space-y-3 motion-safe:animate-pulse">
          <div className="h-4 w-28 rounded-full bg-brand/10" />
          <div className="h-7 w-52 max-w-full rounded bg-brand/10" />
          <div className="h-4 w-72 max-w-full rounded bg-brand/10" />
        </div>
      ) : ready ? (
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand-pressed">
            <span aria-hidden="true" className="size-2 rounded-full bg-brand" />{eyebrow}
          </p>
          <h2 className="mt-2.5 wrap-anywhere text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {STUDENT_STAGE_NAMES[stage]}
          </h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-secondary">{action.description}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {action.to && (!actionRefreshFailed || action.secondary) && (
              <Link to={action.to} className={`gap-2 ${action.secondary ? secondaryClass : primaryClass}`}>
                {action.label}<IconArrowRight aria-hidden="true" />
              </Link>
            )}
            {detailPath && detailPath !== action.to && (
              <Link to={detailPath} className={secondaryClass + ' gap-2 bg-white/65'}>
                <IconDocumentText className="size-4" aria-hidden="true" /> Lihat Detail {stage}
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
          <h3 className="text-sm font-bold text-ink">Langkah Selanjutnya</h3>
          <ul className="mt-2.5 space-y-2.5">
            {steps.map(({ id, label, done }) => (
              <li key={id} className="flex items-start gap-2.5 text-sm leading-snug text-ink">
                <span aria-hidden="true" className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-sm border ${done
                  ? 'border-brand bg-brand text-white' : 'border-brand/40 bg-white/85'}`}>
                  {done && <IconCheck className="size-3" />}
                </span>
                {done && <span className="sr-only">Selesai. </span>}
                <span className="wrap-anywhere">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {ready && <HeroIllustration />}
    </section>
  );
}
