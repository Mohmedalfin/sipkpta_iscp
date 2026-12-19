import { IconCheckCircle, IconClock, IconClipboardCheck, IconExclamationTriangle } from '../../common/Icons.jsx';

export const COMPLETION_STATUS = {
  SIAP_ACC: { hint: 'Syarat bimbingan terpenuhi, menunggu ACC Anda', label: 'Siap ACC', icon: IconClipboardCheck, color: 'text-brand', badge: 'bg-brand-soft text-brand-pressed' },
  BELUM_MEMENUHI: { hint: 'Target bimbingan tervalidasi belum tercapai', label: 'Belum Memenuhi', icon: IconClock, color: 'text-amber-700', badge: 'bg-amber-50 text-amber-800' },
  SUDAH_ACC: { hint: 'Penyelesaian tahap sudah Anda setujui', label: 'Sudah ACC', icon: IconCheckCircle, color: 'text-emerald-700', badge: 'bg-emerald-50 text-emerald-800' },
  KONFIGURASI_BELUM_LENGKAP: { hint: 'Target bimbingan belum diatur Kaprodi', label: 'Konfigurasi Belum Lengkap', icon: IconExclamationTriangle, color: 'text-secondary', badge: 'bg-subtle text-secondary' },
  KONFIGURASI_BELUM_SIAP: { hint: 'Konfigurasi tahap belum siap', label: 'Konfigurasi Belum Siap', icon: IconExclamationTriangle, color: 'text-secondary', badge: 'bg-subtle text-secondary' },
};

export default function CompletionSummary({ statuses, summary, status, onStatus }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {statuses.map(([key, { label, icon: Icon, color, hint }]) => (
        <button type="button" key={key} aria-pressed={status === key} disabled={!summary}
          onClick={() => onStatus(status === key ? '' : key)}
          className={'min-w-0 cursor-pointer rounded-xl border bg-white p-4 text-left transition-colors hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-default ' +
            (status === key ? 'border-brand ring-1 ring-brand/30' : 'border-line')}>
          <span className="flex items-center gap-2 text-xs font-medium text-secondary">
            <Icon className={'size-4.5 shrink-0 ' + color} aria-hidden="true" />{label}
          </span>
          <span className="mt-2 block text-[28px] leading-none font-bold tracking-tight text-ink tabular-nums">{summary?.[key] ?? '–'}</span>
          <span className="mt-1.5 block text-xs text-muted">{hint}</span>
        </button>
      ))}
    </div>
  );
}
