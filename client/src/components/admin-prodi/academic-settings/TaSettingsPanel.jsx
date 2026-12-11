import { useAcademicSettingsList } from '../../../hooks/useAcademicSettingsList.js';
import ContinuationRequirementsPanel from './ContinuationRequirementsPanel.jsx';

export default function TaSettingsPanel() {
  const stages = useAcademicSettingsList('stages');
  const periods = useAcademicSettingsList('periods', { limit: 100 });
  return (
    <ContinuationRequirementsPanel stageCode="TA" sourceStage="ISCP" stages={stages} periods={periods} />
  );
}

