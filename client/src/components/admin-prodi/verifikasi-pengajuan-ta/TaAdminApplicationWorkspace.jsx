import AdminApplicationReviewWorkspace from '../verifikasi-pengajuan-bersama/AdminApplicationReviewWorkspace.jsx';
import { adminTaApplicationApi } from '../../../services/adminPengajuanTa.js';
import { ADMIN_TA_LIST_QUERY } from '../../../services/realtimeQueries.js';

export default function TaAdminApplicationWorkspace() {
  return (
    <AdminApplicationReviewWorkspace
      stage="TA"
      prerequisiteStage="ISCP"
      description="Pemeriksaan berkas persyaratan, data akademik, dan keputusan administratif pengajuan Tugas Akhir mahasiswa."
      api={adminTaApplicationApi}
      listQueryKey={ADMIN_TA_LIST_QUERY}
    />
  );
}
