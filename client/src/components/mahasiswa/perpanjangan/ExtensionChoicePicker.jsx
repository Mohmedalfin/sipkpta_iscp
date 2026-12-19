import { EXTENSION_CHOICES } from '../../../services/perpanjangan.js';
import { EXTENSION_CHOICE_COPY } from '../../../utils/perpanjangan.js';
import { ChoiceCard } from '../pengajuan-bersama/ApplicationFormParts.jsx';

/** Dua kartu jalur; jalur yang tidak diizinkan tetap tampil beserta alasan dari server. */
export default function ExtensionChoicePicker({ allowed, reasons = {}, value, onChange, disabled = false }) {
  return (
    <div role="radiogroup" aria-label="Jalur perpanjangan" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {Object.values(EXTENSION_CHOICES).map((choice) => {
        const copy = EXTENSION_CHOICE_COPY[choice];
        const isAllowed = allowed.includes(choice);
        return (
          <ChoiceCard key={choice} radio selected={value === choice} unavailable={!isAllowed}
            disabled={disabled || !isAllowed} onSelect={() => onChange(choice)}
            title={copy.title} description={copy.description}
            note={!isAllowed && (reasons[choice]?.message ?? 'Jalur ini tidak tersedia untuk perpanjangan Anda.')} />
        );
      })}
    </div>
  );
}
