import { IconCalendarClock, IconCheckCircle, IconExclamationTriangle } from '../../../common/Icons.jsx';
import { summarizeSchedule } from '../../../../utils/applicationProgress.js';

function TickerTrack({ jadwal, dataDiri, fallbackLabel, ariaHidden }) {
  const { deadline, remainingDays } = summarizeSchedule(jadwal);
  const hasDeadline = deadline && deadline !== '-';
  return (
    <div className="inline-flex items-center gap-1.5 pr-1.5 text-xs text-secondary" aria-hidden={ariaHidden}>
      {jadwal && (
        <span className="font-medium text-ink">
          {jadwal.tahun_ajaran && jadwal.semester ? `Periode ${jadwal.tahun_ajaran} ${jadwal.semester}` : fallbackLabel}
        </span>
      )}

      {hasDeadline && (
        <>
          <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-slate-300" />
          <span>
            Batas: <span className="font-medium text-ink">{deadline}</span>
            {remainingDays !== null && <span className="ml-1 text-muted">({remainingDays} hari lagi)</span>}
          </span>
        </>
      )}

      {(jadwal || hasDeadline) && <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-slate-300" />}
      <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${jadwal?.is_open ? 'text-emerald-700' : 'text-muted'}`}>
        <span className={`size-1.5 rounded-full ${jadwal?.is_open ? 'bg-emerald-500' : 'bg-slate-400'}`} />
        {jadwal?.is_open ? 'Pendaftaran Dibuka' : 'Pendaftaran Ditutup'}
      </span>

      {dataDiri && (
        <>
          <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-slate-300" />
          <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${dataDiri.lengkap ? 'text-emerald-700' : 'text-amber-800'}`}>
            {dataDiri.lengkap ? (
              <>
                <IconCheckCircle className="size-3 text-emerald-600 shrink-0" />
                Data Diri Lengkap ({dataDiri.jumlah_terunggah ?? 6}/{dataDiri.jumlah_wajib ?? 6})
              </>
            ) : (
              <>
                <IconExclamationTriangle className="size-3 text-amber-600 shrink-0" />
                Data Diri Belum Lengkap
              </>
            )}
          </span>
        </>
      )}

      <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-slate-300" />
      <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-slate-300" />
    </div>
  );
}

/** Pita jadwal berjalan: periode, batas pendaftaran, dan kelengkapan data diri. */
export default function ScheduleTicker({ jadwal, dataDiri, fallbackLabel }) {
  if (!jadwal && !dataDiri) return null;
  return (
    <div
      className="relative flex items-center overflow-hidden rounded-lg border border-line bg-subtle/40 text-xs text-secondary max-w-full shrink-0 sm:max-w-72 md:max-w-80"
      title="Informasi periode, batas pendaftaran, dan data diri"
    >
      <div className="flex items-center gap-1.5 shrink-0 border-r border-line/80 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-secondary">
        <IconCalendarClock className="size-3.5 text-muted shrink-0" />
      </div>

      <div className="ticker-mask relative flex-1 overflow-hidden pl-2.5 select-none">
        <div className="animate-ticker">
          <TickerTrack jadwal={jadwal} dataDiri={dataDiri} fallbackLabel={fallbackLabel} ariaHidden={false} />
          <TickerTrack jadwal={jadwal} dataDiri={dataDiri} fallbackLabel={fallbackLabel} ariaHidden />
        </div>
      </div>
    </div>
  );
}
