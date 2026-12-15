import { IconCheckCircle, IconExclamationTriangle } from '../../../common/Icons.jsx';
import { STEP_STATUS } from '../../../../utils/applicationProgress.js';
import ScheduleTicker from './ScheduleTicker.jsx';

const CARD_CLASS = {
  [STEP_STATUS.COMPLETED]: 'border-line bg-brand-soft/60',
  [STEP_STATUS.IN_PROGRESS]: 'border-brand/50 bg-white',
  [STEP_STATUS.WARNING]: 'border-line bg-amber-50/40',
  [STEP_STATUS.REJECTED]: 'border-line bg-rose-50/40',
  [STEP_STATUS.PENDING]: 'border-line bg-subtle/30 opacity-70',
  [STEP_STATUS.SKIPPED]: 'border-line bg-subtle/30 opacity-70',
  [STEP_STATUS.STOPPED]: 'border-line bg-subtle/30 opacity-70',
};

const BADGE_CLASS = {
  [STEP_STATUS.COMPLETED]: 'bg-brand-soft text-brand-pressed',
  [STEP_STATUS.IN_PROGRESS]: 'bg-brand text-white',
  [STEP_STATUS.WARNING]: 'bg-amber-100 text-amber-800',
  [STEP_STATUS.REJECTED]: 'bg-rose-100 text-danger',
  [STEP_STATUS.PENDING]: 'bg-white text-muted border border-line',
  [STEP_STATUS.SKIPPED]: 'bg-white text-muted border border-line',
  [STEP_STATUS.STOPPED]: 'bg-white text-muted border border-line',
};

function StepLabel({ status }) {
  switch (status) {
    case STEP_STATUS.COMPLETED:
      return <span className="text-brand-pressed">Selesai</span>;
    case STEP_STATUS.IN_PROGRESS:
      return (
        <span className="inline-flex items-center gap-1 text-brand-pressed">
          <span className="size-1.5 rounded-full bg-brand motion-safe:animate-pulse" />
          Sedang Berjalan
        </span>
      );
    case STEP_STATUS.WARNING:
      return <span className="text-amber-700">Perlu Aksi</span>;
    case STEP_STATUS.REJECTED:
      return <span className="text-danger">Ditolak</span>;
    case STEP_STATUS.SKIPPED:
      return <span className="text-muted">Tidak Diperlukan</span>;
    case STEP_STATUS.STOPPED:
      return <span className="text-muted">Proses dihentikan</span>;
    default:
      return <span className="text-muted">Menunggu</span>;
  }
}

function StepIcon({ status, index }) {
  if (status === STEP_STATUS.COMPLETED) return <IconCheckCircle className="size-4" />;
  if (status === STEP_STATUS.WARNING) return <IconExclamationTriangle className="size-4" />;
  return index + 1;
}

/** Empat kartu tahapan proses akademik, dengan pita jadwal opsional di kanan judul. */
export default function ProgressStepper({ steps, schedule, dataDiri, scheduleFallbackLabel }) {
  return (
    <section aria-label="Tahapan Proses Pengajuan" className="rounded-xl border border-line bg-white p-5 sm:p-6 shadow-2xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-line/60 pb-3.5">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink sm:text-base">Tahapan Proses Akademik</h3>
        </div>
        <ScheduleTicker jadwal={schedule} dataDiri={dataDiri} fallbackLabel={scheduleFallbackLabel} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <div key={step.title} className={`relative rounded-xl border p-4 transition-all ${CARD_CLASS[step.status]}`}>
            <div className="flex items-center justify-between">
              <span className={`flex size-7 items-center justify-center rounded-full text-xs font-bold ${BADGE_CLASS[step.status]}`}>
                <StepIcon status={step.status} index={index} />
              </span>
              <span className="text-[11px] font-semibold">
                <StepLabel status={step.status} />
              </span>
            </div>
            <h4 className="mt-3 text-xs font-bold text-ink sm:text-sm">{step.title}</h4>
            <p className="mt-1 text-xs text-secondary leading-relaxed">{step.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
