import LecturerAssignmentDetail from '../../components/kaprodi/LecturerAssignmentDetail.jsx';
import { KAPRODI_QUOTA_SCOPES } from '../../services/academicStage.js';
import { fetchReviewerQuotaAssignments, kaprodiReviewerKpErrorMessage } from '../../services/kaprodiReviewerKp.js';

const settings = {
  id: 'reviewer-assignments',
  title: 'Detail penugasan Reviewer',
  description: 'Daftar proposal mahasiswa yang ditugaskan kepada dosen pada periode dan cakupan yang dipilih.',
  countLabel: 'Proposal sesuai filter',
  unit: 'proposal',
  listTitle: 'Proposal yang ditugaskan',
  proposalLabel: 'Judul proposal',
  errorTitle: 'Penugasan Reviewer gagal dimuat',
  emptyTitle: 'Belum ada proposal yang ditugaskan',
  invalidTitle: 'Konteks penugasan Reviewer tidak valid',
  scopes: KAPRODI_QUOTA_SCOPES,
  queryFamily: 'kaprodi-reviewer-quota-assignments',
  fetchAssignments: fetchReviewerQuotaAssignments,
  errorMessage: kaprodiReviewerKpErrorMessage,
};

export default function DetailPenugasanReviewerPage() {
  return <LecturerAssignmentDetail settings={settings} />;
}
