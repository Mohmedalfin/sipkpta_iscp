import { useAcademicSettingsList } from '../../../hooks/useAcademicSettingsList.js';
import ContinuationRequirementsPanel from './ContinuationRequirementsPanel.jsx';
import TaCompletionRulesPanel from './TaCompletionRulesPanel.jsx';

export default function TaSettingsPanel() {
  const stages = useAcademicSettingsList('stages');
  const periods = useAcademicSettingsList('periods', { limit: 100 });
  const stage = stages.data.find((row) => row.kode_tahap === 'TA');

  return (
    <div className="space-y-8">
      <ContinuationRequirementsPanel stageCode="TA" sourceStage="ISCP" stages={stages} periods={periods} />
      {stage && <TaCompletionRulesPanel stage={stage} periods={periods} />}
    </div>
  );
}

