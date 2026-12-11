import { EXTENSION_STAGES } from '../../../services/perpanjangan.js';

const STAGE_LABEL = Object.freeze({ KP: 'Kerja Praktik', ISCP: 'Capstone Project', TA: 'Tugas Akhir' });

export default function ExtensionStageTabs({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Tahap perpanjangan" className="flex gap-1 overflow-x-auto border-b border-line">
      {EXTENSION_STAGES.map((stage) => {
        const active = stage === value;
        return (
          <button key={stage} type="button" role="tab" id={`perpanjangan-tab-${stage}`} aria-selected={active}
            aria-controls="perpanjangan-panel" onClick={() => onChange(stage)}
            className={`-mb-px shrink-0 cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              active ? 'border-brand text-brand' : 'border-transparent text-secondary hover:text-ink'}`}>
            {stage}
            <span className="ml-2 hidden text-xs font-medium text-muted sm:inline">{STAGE_LABEL[stage]}</span>
          </button>
        );
      })}
    </div>
  );
}
