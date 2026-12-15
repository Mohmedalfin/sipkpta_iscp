import { EXTENSION_STATUS } from '../../../utils/perpanjangan.js';

const TONE_CLASS = Object.freeze({
  neutral: 'border-line bg-subtle text-secondary',
  info: 'border-blue-200 bg-blue-50 text-blue-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  danger: 'border-rose-200 bg-rose-50 text-rose-800',
});

/** Label status selalu berupa teks; warna hanya pelengkap. */
export default function ExtensionStatusBadge({ status }) {
  const { label, tone } = EXTENSION_STATUS[status] ?? EXTENSION_STATUS.DRAFT;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE_CLASS[tone]}`}>
      {label}
    </span>
  );
}
