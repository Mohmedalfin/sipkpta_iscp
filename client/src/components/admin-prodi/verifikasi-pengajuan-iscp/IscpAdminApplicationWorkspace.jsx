import AdminApplicationReviewWorkspace from '../verifikasi-pengajuan-bersama/AdminApplicationReviewWorkspace.jsx';
import { adminIscpApplicationApi } from '../../../services/adminPengajuanIscp.js';
import { ADMIN_ISCP_LIST_QUERY } from '../../../services/realtimeQueries.js';

export default function IscpAdminApplicationWorkspace() {
  return (
    <AdminApplicationReviewWorkspace
      stage="ISCP"
      prerequisiteStage="KP"
      description="Pemeriksaan berkas persyaratan, validasi kelayakan data akademik, dan persetujuan (ACC Administratif) pengajuan Capstone Project (ISCP) mahasiswa."
      api={adminIscpApplicationApi}
      listQueryKey={ADMIN_ISCP_LIST_QUERY}
    />
  );
}
