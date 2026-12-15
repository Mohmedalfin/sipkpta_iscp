import ErrorBanner from '../../common/ErrorBanner.jsx';
import { IconCalendar, IconClock, IconInformationCircle } from '../../common/Icons.jsx';
import { formatDateTime, formatGuidancePeriod } from '../../../utils/bimbinganFormat.js';
import { DASHBOARD_SCHEDULE_LABEL } from '../../../utils/studentDashboard.js';
import { DashboardHeading, dashboardPanelClass } from './DashboardOverview.jsx';

export function DashboardActivity({ events, pending, failed, onRetry }) {
  return (
    <section className={dashboardPanelClass} aria-label="Aktivitas terbaru">
      <DashboardHeading icon={IconClock}>Aktivitas Terbaru</DashboardHeading>
      {events.length > 0 ? (
        <ol className="relative mt-3 divide-y divide-line">
          {events.map(({ id, title, description, at }, index) => (
            <li key={id} className="relative flex gap-2.5 py-2 after:absolute after:top-4 after:bottom-[-1rem] after:left-[3px] after:w-0.5 after:bg-line last:after:hidden">
              <span aria-hidden="true" className={`relative z-10 mt-1.5 size-2 shrink-0 rounded-full ring-2 ring-white ${index === 0 ? 'bg-brand' : 'bg-line'}`} />
              <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="wrap-break-word text-sm font-semibold text-ink">{title}</p>
                  {description && <p className="mt-0.5 wrap-break-word text-xs text-secondary">{description}</p>}
                </div>
                <time dateTime={at} className="shrink-0 whitespace-nowrap text-xs text-muted">{formatDateTime(at)}</time>
              </div>
            </li>
          ))}
        </ol>
      ) : pending && !failed ? (
        <div aria-label="Memuat aktivitas" aria-busy="true" className="mt-3 h-14 rounded-xl bg-subtle motion-safe:animate-pulse" />
      ) : !failed && <p className="mt-3 text-sm text-secondary">Belum ada aktivitas akademik yang tercatat.</p>}
      {failed && <div className="mt-3">
        <ErrorBanner title="Aktivitas belum dapat dimuat" message="Sebagian aktivitas mungkin belum tampil." onRetry={onRetry} />
      </div>}
    </section>
  );
}

function ScheduleEntry({ title, period, status, opens, closes }) {
  const dates = [['Mulai', opens], ['Batas Akhir', closes]]
    .map(([label, value]) => [label, value, formatDateTime(value)]).filter(([, , formatted]) => formatted !== '-');
  return (
    <div tabIndex={0} className="scrollbar-thin max-h-36 overflow-y-auto focus-visible:outline-2 focus-visible:outline-brand">
      <p className="text-sm font-semibold text-ink">{title}</p>
      {period && <p className="mt-1 text-xs text-secondary">{formatGuidancePeriod(period)}</p>}
      <p className="mt-1.5 text-xs font-medium text-brand-pressed">{status}</p>
      {dates.length > 0 && <dl className="mt-3 space-y-2 text-xs">
        {dates.map(([label, value, formatted]) => <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
          <dt className="text-secondary">{label}</dt>
          <dd className="whitespace-nowrap font-semibold text-ink"><time dateTime={value}>{formatted}</time></dd>
        </div>)}
      </dl>}
    </div>
  );
}

export function DashboardSchedule({ stage, schedule, disposition, state, onRetry, retrying }) {
  return (
    <section className={dashboardPanelClass} aria-label="Jadwal dan tenggat">
      <DashboardHeading icon={IconCalendar}>Jadwal &amp; Tenggat</DashboardHeading>
      {disposition ? (
        <div className="mt-3 border-t border-line pt-3">
          <ScheduleEntry title={"Jadwal Penetapan Pembimbing " + stage} period={disposition.periode}
            status={disposition.status_jadwal === 'DIBUKA' ? 'Sedang berlangsung' : 'Akan dibuka'}
            opens={disposition.tanggal_buka} closes={disposition.tanggal_tutup} />
        </div>
      ) : state === 'loading' ? (
        <div aria-label="Memuat jadwal" aria-busy="true" className="mt-3 h-14 rounded-xl bg-subtle motion-safe:animate-pulse" />
      ) : state === 'error' ? (
        <div className="mt-3">
          <ErrorBanner title="Jadwal belum dapat dimuat" message="Coba lagi untuk melihat jadwal pengajuan."
            onRetry={onRetry} retrying={retrying} />
        </div>
      ) : state === 'unavailable' ? (
        <p className="mt-3 text-sm text-secondary">Jadwal yang relevan belum dapat dipastikan.</p>
      ) : (
        <div className="mt-3 border-t border-line pt-3">
          <ScheduleEntry {...schedule} title={"Pengajuan Reguler " + stage} status={DASHBOARD_SCHEDULE_LABEL[schedule.status]} />
        </div>
      )}
    </section>
  );
}

export function DashboardQuickSummary({ action, state, application, proposalRevision, activeReviewAvailable }) {
  const messages = [];
  if (action?.kind === 'identity' || action?.kind === 'identity-wait') messages.push(action.title);
  if (application?.status_pengajuan === 'DIAJUKAN' && application.status_pemeriksaan_berkas === 'BELUM_OK') {
    messages.push('Berkas pengajuan perlu diperbaiki.');
  }
  if (application?.status_pengajuan === 'DIAJUKAN' && application.status_pemeriksaan_akademik === 'BELUM_OK') {
    messages.push('Data akademik perlu diperbaiki.');
  }
  if (proposalRevision) messages.push('Reviewer meminta perbaikan proposal versi terkini.');
  else if (activeReviewAvailable) messages.push('Hasil review proposal tersedia di halaman pengajuan.');
  return (
    <section className={dashboardPanelClass} aria-label="Ringkasan cepat">
      <DashboardHeading icon={IconInformationCircle}>Ringkasan Cepat</DashboardHeading>
      {state === 'loading' ? (
        <div aria-label="Memuat ringkasan" aria-busy="true" className="mt-3 h-14 rounded-xl bg-subtle motion-safe:animate-pulse" />
      ) : (
        <ul className="mt-3 space-y-2">
          {(messages.length > 0 ? messages.slice(0, 3) : [state === 'error'
            ? 'Informasi tambahan belum dapat dimuat.'
            : 'Tidak ada tindakan tambahan saat ini.']).map((message) => (
            <li key={message} className="rounded-xl bg-brand-soft px-3 py-2.5 text-xs leading-relaxed text-ink">{message}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
