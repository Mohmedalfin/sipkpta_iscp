import { IconCheckCircle } from '../../common/Icons.jsx';
import { EXTENSION_CHOICES } from '../../../services/perpanjangan.js';
import { EXTENSION_CHOICE_COPY } from '../../../utils/perpanjangan.js';

/** Dua kartu jalur; jalur yang tidak diizinkan tetap tampil beserta alasan dari server. */
export default function ExtensionChoicePicker({ allowed, reasons = {}, value, onChange, disabled = false }) {
  return (
    <div role="radiogroup" aria-label="Jalur perpanjangan" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {Object.values(EXTENSION_CHOICES).map((choice) => {
        const copy = EXTENSION_CHOICE_COPY[choice];
        const isAllowed = allowed.includes(choice);
        const selected = value === choice;
        return (
          <button key={choice} type="button" role="radio" aria-checked={selected} disabled={disabled || !isAllowed}
            onClick={() => onChange(choice)}
            className={`rounded-xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              selected ? 'border-brand bg-brand-soft' : 'border-line bg-white'} ${
              isAllowed ? 'cursor-pointer hover:border-brand/60' : 'cursor-not-allowed bg-subtle/60 opacity-70'}`}>
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-ink">{copy.title}</span>
              {selected && <IconCheckCircle className="size-5 shrink-0 text-brand" />}
            </span>
            <span className="mt-1.5 block text-xs leading-relaxed text-secondary">{copy.description}</span>
            {!isAllowed && (
              <span className="mt-2 block text-xs font-medium text-amber-800">
                {reasons[choice]?.message ?? 'Jalur ini tidak tersedia untuk perpanjangan Anda.'}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
