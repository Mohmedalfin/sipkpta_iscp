import RegularApplicationWorkspace from '../pengajuan-bersama/RegularApplicationWorkspace.jsx';
import { pengajuanTaErrorMessage, taApplicationApi } from '../../../services/pengajuanTa.js';

const TA = {
  stage: 'TA',
  prerequisiteStage: 'ISCP',
  title: 'Pengajuan Tugas Akhir (TA)',
  description: 'Pilih jalur topik, lengkapi dokumen, dan pantau status pengajuan Tugas Akhir.',
  periodsKey: 'periode_ta',
  sourceKey: 'eligible_iscp_pengajuan_id',
  prerequisiteKey: 'basic_prerequisite_met',
  api: taApplicationApi,
  errorMessage: pengajuanTaErrorMessage,
};

export default function TaApplicationWorkspace() {
  return <RegularApplicationWorkspace config={TA} />;
}
