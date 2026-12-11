import { IconCheckCircle, IconClock, IconClipboardCheck, IconExclamationTriangle } from '../../common/Icons.jsx';
import SummaryMetricContent from '../../common/SummaryMetricContent.jsx';

export const COMPLETION_STATUS = {
  SIAP_ACC: { label: 'Siap ACC', icon: IconClipboardCheck, color: 'text-brand', badge: 'bg-brand-soft text-brand-pressed' },
  BELUM_MEMENUHI: { label: 'Belum Memenuhi', icon: IconClock, color: 'text-amber-700', badge: 'bg-amber-50 text-amber-800' },
  SUDAH_ACC: { label: 'Sudah ACC', icon: IconCheckCircle, color: 'text-emerald-700', badge: 'bg-emerald-50 text-emerald-800' },
  KONFIGURASI_BELUM_LENGKAP: { label: 'Konfigurasi Belum Lengkap', icon: IconExclamationTriangle, color: 'text-secondary', badge: 'bg-subtle text-secondary' },
  KONFIGURASI_BELUM_SIAP: { label: 'Konfigurasi Belum Siap', icon: IconExclamationTriangle, color: 'text-secondary', badge: 'bg-subtle text-secondary' },
};

export default function CompletionSummary({ statuses, summary, status, onStatus }) {
  return (
    <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      {statuses.map(([key, { label, icon, color }]) => (
        <button type="button" key={key} aria-pressed={status === key} disabled={!summary}
          onClick={() => onStatus(status === key ? '' : key)}
          className={'rounded-[18px] border bg-white p-4 text-left transition-colors hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-brand sm:p-5 ' +
            (status === key ? 'border-brand ring-1 ring-brand/30' : 'border-line')}>
          <SummaryMetricContent icon={icon} iconColor={color} value={summary?.[key] ?? '–'} title={label} />
        </button>
      ))}
    </div>
  );
}
