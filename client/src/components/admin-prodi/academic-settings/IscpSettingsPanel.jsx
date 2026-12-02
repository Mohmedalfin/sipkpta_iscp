import { useAcademicSettingsList } from '../../../hooks/useAcademicSettingsList.js';
import ContinuationRequirementsPanel from './ContinuationRequirementsPanel.jsx';

export default function IscpSettingsPanel() {
  const stages = useAcademicSettingsList('stages');
  const periods = useAcademicSettingsList('periods', { limit: 100 });
  return <ContinuationRequirementsPanel stageCode="ISCP" sourceStage="KP" stages={stages} periods={periods} />;
}
