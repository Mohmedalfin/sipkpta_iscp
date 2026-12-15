import { EXTENSION_STAGES } from '../../../services/perpanjangan.js';
import AcademicStageTab from '../../common/AcademicStageTab.jsx';

export default function ExtensionStageTabs({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Tahap perpanjangan" className="flex gap-1 overflow-x-auto border-b border-line">
      {EXTENSION_STAGES.map((stage) => {
        const active = stage === value;
        return (
          <AcademicStageTab key={stage} stage={stage} active={active} type="button" role="tab"
            id={"perpanjangan-tab-" + stage} aria-selected={active}
            aria-controls="perpanjangan-panel" onClick={() => onChange(stage)} />
        );
      })}
    </div>
  );
}
