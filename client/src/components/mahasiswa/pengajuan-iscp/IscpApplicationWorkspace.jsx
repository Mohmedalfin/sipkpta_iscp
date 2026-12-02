import RegularApplicationWorkspace from '../pengajuan-bersama/RegularApplicationWorkspace.jsx';
import { iscpApplicationApi, pengajuanIscpErrorMessage } from '../../../services/pengajuanIscp.js';

const ISCP = {
  stage: 'ISCP',
  prerequisiteStage: 'KP',
  title: 'Pengajuan Capstone Project (ISCP)',
  description: 'Formulir usulan Information Systems Capstone Project, pemilihan jalur topik (LANJUT / BARU), kelayakan akademik, dan pelacakan verifikasi Program Studi.',
  periodsKey: 'periode_iscp',
  sourceKey: 'eligible_kp_pengajuan_id',
  prerequisiteKey: 'is_prasyarat_kp_terpenuhi',
  api: iscpApplicationApi,
  errorMessage: pengajuanIscpErrorMessage,
};

export default function IscpApplicationWorkspace() {
  return <RegularApplicationWorkspace config={ISCP} />;
}
