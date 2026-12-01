import LecturerQuotaPage from '../../components/kaprodi/LecturerQuotaPage.jsx';
import { fetchReviewerQuotas, kaprodiReviewerKpErrorMessage, saveReviewerQuota } from '../../services/kaprodiReviewerKp.js';

const settings = {
  id: 'reviewer',
  kind: 'Reviewer',
  title: 'Kuota Reviewer',
  description: 'Kelola batas penugasan review proposal setiap dosen per periode akademik.',
  limitLabel: 'Batas kuota',
  unit: 'proposal',
  emptyTitle: 'Belum ada dosen Reviewer',
  detailBase: '/kaprodi/penugasan-reviewer/kuota',
  detailLabel: 'Lihat penugasan Reviewer',
  scopeNote: (scope) => scope === 'GABUNGAN'
    ? 'Kuota gabungan dipakai bersama oleh penugasan Reviewer KP, ISCP, dan TA pada periode terpilih.'
    : 'Kuota khusus ' + scope + ' terpakai saat penugasan Reviewer ditetapkan pada periode terpilih.',
  getSavedLimit: (lecturer) => lecturer.kuota?.batas_kuota ?? 0,
  fetchQuotas: fetchReviewerQuotas,
  saveQuota: saveReviewerQuota,
  errorMessage: kaprodiReviewerKpErrorMessage,
};

export default function KuotaReviewerPage() {
  return <LecturerQuotaPage settings={settings} />;
}
