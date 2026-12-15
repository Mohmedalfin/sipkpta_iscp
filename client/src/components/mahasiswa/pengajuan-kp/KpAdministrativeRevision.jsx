import {
  pengajuanKpErrorMessage, reviseKpApplication, sendKpRevision, uploadKpDocument,
} from '../../../services/pengajuanKp.js';
import ApplicationAdministrativeRevision from '../pengajuan-bersama/ApplicationAdministrativeRevision.jsx';

const api = {
  uploadDocument: uploadKpDocument,
  saveFields: (id, _category, fields) => reviseKpApplication(id, fields),
  async send(id, categories, onSent) {
    if (!categories.length) return;
    await sendKpRevision(id, categories);
    categories.forEach(onSent);
  },
};

export default function KpAdministrativeRevision({ pengajuan, persyaratan, onRefresh }) {
  return <ApplicationAdministrativeRevision stage="KP" detail={pengajuan} requirements={persyaratan}
    api={api} errorMessage={pengajuanKpErrorMessage} onRefresh={onRefresh} />;
}
