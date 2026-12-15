import { Link } from 'react-router-dom';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { IconAcademicCap, IconArrowRight, IconBriefcase, IconCheck, IconClipboardCheck, IconClock, IconCube, IconDocumentText, IconLockClosed, IconUsers } from '../../common/Icons.jsx';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import { dashboardGuidancePath, dashboardGuidanceSessions, GUIDANCE_COMPLETION_LABELS, STUDENT_STAGE_NAMES } from '../../../utils/studentDashboard.js';
import { DashboardHeading, dashboardPanelClass } from './DashboardOverview.jsx';

const stepTone = {
  completed: 'border-brand bg-brand text-white',
  current: 'border-brand bg-brand text-white',
  pending: 'border-line bg-white text-muted',
};

const stepStatusTone = {
  completed: 'bg-brand-soft text-brand-pressed',
  current: 'bg-brand/10 text-brand-pressed',
  pending: 'bg-subtle text-secondary',
};

const stepIcons = { KP: IconBriefcase, ISCP: IconCube, TA: IconAcademicCap };
const stepRail = {
  completed: 'after:bg-brand',
  current: 'after:bg-[linear-gradient(to_bottom,var(--color-brand)_55%,var(--color-line)_55%)] @min-[600px]/journey:after:bg-[linear-gradient(to_right,var(--color-brand)_55%,var(--color-line)_55%)]',
  pending: 'after:bg-line',
};

export function DashboardAcademicSteps({ steps, loading }) {
  const currentIndex = steps.findIndex(({ state }) => state === 'current');
  return (
    <section className={dashboardPanelClass + ' @container/journey'} aria-label="Perjalanan akademik">
      <DashboardHeading icon={IconAcademicCap}>Perjalanan Akademik</DashboardHeading>
      <ol aria-busy={loading || undefined}
        className="mt-5 grid gap-(--journey-gap) [--journey-gap:0.75rem] @min-[600px]/journey:grid-cols-3">
        {steps.map(({ code, state, label }, index) => {
          const StageIcon = stepIcons[code];
          const StatusIcon = state === 'completed' ? IconCheck
            : currentIndex >= 0 && index > currentIndex + 1 ? IconLockClosed : IconClock;
          return (
          <li key={code} aria-current={state === 'current' ? 'step' : undefined}
            className={`relative flex min-w-0 gap-2.5 @min-[600px]/journey:flex-col @min-[600px]/journey:gap-3.5
              after:absolute after:top-4.5 after:left-4.5 after:h-[calc(100%+var(--journey-gap))] after:w-0.5
              after:-translate-x-1/2 last:after:hidden @min-[600px]/journey:after:left-1/2 @min-[600px]/journey:after:h-0.5
              @min-[600px]/journey:after:w-[calc(100%+var(--journey-gap))] @min-[600px]/journey:after:translate-x-0 ${stepRail[state]}`}>
            <span aria-hidden="true"
              className={`relative z-10 grid size-9 shrink-0 place-items-center self-start rounded-full border-2
                text-sm font-bold ring-4 ring-white @min-[600px]/journey:self-center ${stepTone[state]}`}>
              {state === 'completed' ? <IconCheck /> : index + 1}
            </span>
            <div className={`flex min-w-0 flex-1 flex-col items-start gap-3 rounded-xl border p-2.5
              @min-[600px]/journey:px-2 @min-[740px]/journey:p-4 ${state === 'current' ? 'border-brand/25 bg-brand-soft' : 'border-line bg-white'}`}>
              <div className="flex w-full min-w-0 items-center gap-2.5 @min-[680px]/journey:gap-3">
                <StageIcon className={`size-6 shrink-0 ${state === 'pending' ? 'text-muted' : 'text-brand'}`} aria-hidden="true" />
                <div className="min-w-0 border-l border-line pl-2.5 @min-[680px]/journey:pl-3">
                  <p className="text-sm font-bold text-ink">{code}</p>
                  <p className="mt-0.5 text-xs leading-snug text-secondary">{STUDENT_STAGE_NAMES[code]}</p>
                </div>
              </div>
              {loading ? <span className="mt-auto block h-6 w-24 max-w-full rounded-full bg-subtle motion-safe:animate-pulse" />
                : <p title={label} className={`mt-auto inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium leading-snug
                  @min-[600px]/journey:px-1.5 @min-[600px]/journey:text-[11px] @min-[740px]/journey:px-2 @min-[740px]/journey:text-xs ${stepStatusTone[state]}`}>
                  {state === 'current'
                    ? <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand" />
                    : <StatusIcon aria-hidden="true" className="size-3.5 shrink-0 @min-[600px]/journey:hidden @min-[740px]/journey:block" />}
                  <span className="min-w-0 truncate">{label}</span>
                </p>}
            </div>
          </li>
          );
        })}
      </ol>
    </section>
  );
}

export function DashboardGuidance({ stage, guidance, progress, proof, state }) {
  const { count, target } = dashboardGuidanceSessions(progress.data, proof.data);
  const completion = GUIDANCE_COMPLETION_LABELS[proof.data?.status];
  const destination = guidance ? dashboardGuidancePath(stage, guidance.id) : null;
  const rows = guidance ? [
    { label: 'Dosen Pembimbing', Icon: IconAcademicCap, value: guidance.pembimbing.dosen.nama_lengkap },
    { label: 'Sesi Tervalidasi', Icon: IconClipboardCheck,
      value: count !== null ? (target ? count + ' dari ' + target + ' sesi' : count + ' sesi')
        : progress.isPending ? 'Memuat…' : 'Belum tersedia' },
    { label: 'Status Penyelesaian', Icon: IconCheck, badge: Boolean(completion),
      value: completion ?? (proof.isPending ? 'Memuat…' : 'Belum tersedia') },
  ] : [];
  const failures = [progress, proof].filter((query) => query.isError);
  return (
    <section className={dashboardPanelClass + ' @container/guidance'} aria-label="Bimbingan aktif">
      <h2 className="flex items-center gap-3 text-base font-bold tracking-tight text-ink">
        <IconUsers className="size-5 shrink-0 text-brand" aria-hidden="true" />
        Bimbingan Aktif
      </h2>
      {guidance ? (
        <>
          <dl className="mt-4 grid divide-y divide-line
            @min-[400px]/guidance:grid-cols-[minmax(8.75rem,1fr)_max-content_minmax(8.25rem,1.3fr)]
            @min-[400px]/guidance:divide-x @min-[400px]/guidance:divide-y-0">
            {rows.map(({ label, Icon, value, badge }) => (
              <div key={label} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] content-start items-center
                gap-x-1.5 gap-y-1 py-2.5 first:pt-0 last:pb-0 @min-[400px]/guidance:px-1.5
                @min-[400px]/guidance:py-0 @min-[400px]/guidance:first:pl-0 @min-[400px]/guidance:last:pr-0
                @min-[540px]/guidance:px-3">
                <Icon className="size-4 shrink-0 text-muted" aria-hidden="true" />
                <dt className="text-xs leading-snug text-secondary">{label}</dt>
                <dd className={
                  'col-start-2 min-w-0 leading-snug @min-[400px]/guidance:[grid-column:1/-1] ' + (badge
                    ? 'w-fit max-w-full rounded-full bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-pressed text-pretty'
                    : 'wrap-break-word text-sm font-semibold text-ink')}
                >{value || 'Belum tersedia'}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 grid min-w-0 items-center gap-3 border-t border-line pt-4
            @min-[432px]/guidance:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 items-start gap-2.5">
              <IconDocumentText className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-secondary">Judul Penelitian {stage}</p>
                <p className="mt-1 wrap-break-word text-sm font-semibold leading-relaxed text-ink">
                  {guidance.versi_topik?.judul_penelitian || 'Judul belum tersedia'}
                </p>
              </div>
            </div>
            <Link to={destination}
              className="inline-flex w-fit max-w-full items-center gap-2 whitespace-nowrap rounded-xl bg-brand-soft px-3 py-2.5
                text-xs font-semibold @min-[540px]/guidance:text-sm text-brand-pressed hover:bg-brand/15
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              Buka Bimbingan <IconArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
          {failures.length > 0 && <div className="mt-3">
            <ErrorBanner title="Data bimbingan belum lengkap" message="Progres atau status penyelesaian belum dapat diperbarui."
              onRetry={() => Promise.all(failures.map((query) => query.refetch({ cancelRefetch: false })))} />
          </div>}
        </>
      ) : state === 'loading' ?
        <div aria-label="Memuat ringkasan bimbingan" aria-busy="true" className="mt-4 h-16 rounded-xl bg-subtle motion-safe:animate-pulse" /> :
        <p className="mt-3 text-sm text-secondary">{state === 'error' ? 'Status bimbingan belum dapat dipastikan.' : 'Belum ada bimbingan aktif.'}</p>}
    </section>
  );
}

export function DashboardApplications({ rows, failedLists }) {
  return (
    <section className={dashboardPanelClass + ' @container/applications'} aria-label="Status pengajuan akademik">
      <DashboardHeading icon={IconDocumentText}>Status Pengajuan Akademik</DashboardHeading>
      <div tabIndex={0} role="region" aria-label="Tabel status pengajuan"
        className="scrollbar-thin mt-3 overflow-x-auto rounded-lg border border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        <table className="w-full min-w-max text-left text-xs whitespace-nowrap
          [&_th]:px-2 [&_td]:px-2 @min-[540px]/applications:[&_th]:px-3 @min-[540px]/applications:[&_td]:px-3">
          <thead className="bg-brand-soft text-ink">
            <tr>
              <th scope="col" className="py-2">Tahap</th>
              <th scope="col" className="py-2">Jenis Pengajuan</th>
              <th scope="col" className="py-2">Status</th>
              <th scope="col" className="py-2">Terakhir Diperbarui</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ stage, type, status, updatedAt, to }) => (
              <tr key={stage}>
                <th scope="row" className="py-2 font-semibold text-brand-pressed">
                  {to ? <Link to={to} aria-label={`Lihat pengajuan ${stage}`}
                    className="rounded-sm underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">{stage}</Link> : stage}
                </th>
                <td className="py-2 text-secondary">{type ?? '—'}</td>
                <td className="py-2">
                  <span className={`inline-block rounded-lg px-2 py-0.5 ${status === 'ACC' ? 'bg-brand-soft font-semibold text-brand-pressed' :
                    status === 'Tidak ACC' ? 'bg-rose-50 text-danger' : 'bg-subtle text-secondary'}`}>{status}</span>
                </td>
                <td className="py-2 text-secondary">
                  {updatedAt ? <time dateTime={updatedAt}>{formatDateTime(updatedAt)}</time> : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {failedLists.length > 0 && <div className="mt-3">
        <ErrorBanner title="Status belum lengkap" message="Sebagian data pengajuan belum dapat diperbarui."
          onRetry={() => Promise.all(failedLists.map((query) => query.refetch({ cancelRefetch: false })))} />
      </div>}
    </section>
  );
}
