import { IconCalendar } from './Icons.jsx';
import ProgressBar from './ProgressBar.jsx';
import useRunningPeriod from '../../hooks/useRunningPeriod.js';
import { periodTitle, runningPeriodProgress } from '../../utils/academicPeriod.js';
import { formatShortDate } from '../../utils/bimbinganFormat.js';

const stripClass = 'flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl border border-line bg-white px-5 py-4';

function StatusPill({ running }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
      running ? 'bg-emerald-50 text-emerald-800' : 'bg-subtle text-secondary'}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${running ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      {running ? 'Sedang berjalan' : 'Tidak aktif'}
    </span>
  );
}

function PeriodHeading({ title, running }) {
  return (
    <div className="flex items-center gap-3">
      <IconCalendar className="size-4.5 shrink-0 text-brand" aria-hidden="true" />
      <div>
        <p className="text-xs font-medium text-secondary">Periode akademik</p>
        <p className="mt-0.5 flex items-center gap-2.5 text-base font-bold text-ink">{title} <StatusPill running={running} /></p>
      </div>
    </div>
  );
}

/** Periode akademik berjalan (ditetapkan Admin Prodi) beserta kemajuan waktunya; null selama belum dimuat atau gagal dimuat. */
export default function RunningPeriodStrip() {
  const { data: period, isSuccess } = useRunningPeriod();
  if (!isSuccess) return null;
  if (!period) {
    return (
      <section aria-label="Periode akademik" className={stripClass}>
        <PeriodHeading title="Belum ada periode berjalan" running={false} />
        <p className="text-xs text-muted">Periode ditetapkan Admin Prodi. Hubungi Admin Prodi bila periode belum diatur.</p>
      </section>
    );
  }
  const { percent, daysLeft } = runningPeriodProgress(period);
  const range = `${formatShortDate(period.tanggal_mulai)} – ${formatShortDate(period.tanggal_selesai)}`;
  return (
    <section aria-label="Periode akademik" className={stripClass}>
      <PeriodHeading title={periodTitle(period)} running />
      <div aria-hidden="true" className="h-9 w-px bg-line max-sm:hidden" />
      <div className="min-w-[260px] flex-1">
        <div className="flex items-baseline justify-between gap-3 text-xs">
          <span className="font-medium tabular-nums text-ink">{range}</span>
          <span className="text-secondary">{daysLeft > 0 ? `Sisa ${daysLeft} hari` : 'Hari terakhir periode'}</span>
        </div>
        <ProgressBar value={percent} max={100} label="Kemajuan periode akademik" valueText={`${percent}% periode berlalu, ${range}`} className="mt-1.5 h-1.5" />
      </div>
      <p className="text-xs text-muted">Ditetapkan Admin Prodi</p>
    </section>
  );
}
