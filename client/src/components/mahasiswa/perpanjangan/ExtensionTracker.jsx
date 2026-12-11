import { IconCheckCircle, IconClock, IconExclamationCircle } from '../../common/Icons.jsx';
import { trackerSteps } from '../../../utils/perpanjangan.js';

const STATE_STYLE = Object.freeze({
  done: { Icon: IconCheckCircle, icon: 'text-emerald-600', text: 'text-ink', hint: 'Selesai' },
  current: { Icon: IconClock, icon: 'text-brand', text: 'text-ink', hint: 'Sedang berjalan' },
  blocked: { Icon: IconExclamationCircle, icon: 'text-rose-600', text: 'text-rose-800', hint: 'Perlu perhatian' },
  todo: { Icon: IconClock, icon: 'text-muted', text: 'text-muted', hint: 'Belum dimulai' },
});

export default function ExtensionTracker({ detail }) {
  return (
    <section aria-labelledby="perpanjangan-progres" className="rounded-xl border border-line bg-white p-5 shadow-2xs">
      <h3 id="perpanjangan-progres" className="border-b border-line pb-3 text-sm font-bold text-ink sm:text-base">
        Progres Pengajuan
      </h3>
      <ol className="mt-4 space-y-3">
        {trackerSteps(detail).map((step) => {
          const { Icon, icon, text, hint } = STATE_STYLE[step.state];
          return (
            <li key={step.key} className="flex items-start gap-3">
              <Icon className={`mt-0.5 size-5 shrink-0 ${icon}`} aria-hidden="true" />
              <div>
                <p className={`text-sm font-semibold ${text}`}>{step.label}</p>
                <p className="text-xs text-muted">{hint}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
