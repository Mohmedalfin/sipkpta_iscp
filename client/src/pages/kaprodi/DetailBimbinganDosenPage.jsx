import LecturerAssignmentDetail from '../../components/kaprodi/LecturerAssignmentDetail.jsx';
import { KAPRODI_QUOTA_SCOPES } from '../../services/academicStage.js';
import { fetchSupervisorGuidance, kaprodiFinalisasiKpErrorMessage, supervisorQuotaQueryOptions } from '../../services/kaprodiFinalisasiKp.js';

const settings = {
  id: 'supervisor-guidance',
  title: 'Detail bimbingan dosen',
  description: 'Daftar mahasiswa sesuai dosen, periode akademik, dan cakupan kuota.',
  countLabel: 'Mahasiswa sesuai filter',
  unit: 'mahasiswa',
  listTitle: 'Mahasiswa bimbingan',
  proposalLabel: 'Judul',
  showSource: true,
  errorTitle: 'Bimbingan gagal dimuat',
  emptyTitle: 'Belum ada mahasiswa bimbingan',
  invalidTitle: 'Konteks bimbingan tidak valid',
  scopes: KAPRODI_QUOTA_SCOPES,
  queryFamily: 'kaprodi-supervisor-guidance',
  fetchAssignments: fetchSupervisorGuidance,
  queryOptions: supervisorQuotaQueryOptions,
  errorMessage: kaprodiFinalisasiKpErrorMessage,
};

export default function DetailBimbinganDosenPage() {
  return <LecturerAssignmentDetail settings={settings} />;
}
