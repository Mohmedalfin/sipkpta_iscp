import LecturerQuotaPage from '../../components/kaprodi/LecturerQuotaPage.jsx';
import {
  fetchSupervisorQuotas, isSupervisorQuotaStageUnavailable, kaprodiFinalisasiKpErrorMessage,
  saveSupervisorQuota, supervisorQuotaQueryOptions,
} from '../../services/kaprodiFinalisasiKp.js';

const scopeNotes = {
  GABUNGAN: 'Warisan dihitung sebagai pemakaian dan dapat menghabiskan sisa penetapan manual gabungan.',
  KP: 'Batas manual KP berlaku untuk periode terpilih.',
  ISCP: 'Warisan tetap dihitung sebagai pemakaian. Batas manual berlaku untuk penetapan manual pada periode terpilih.',
  TA: 'Warisan dari ISCP dihitung sebagai pemakaian. Batas manual berlaku untuk penetapan manual TA pada periode terpilih.',
};

const settings = {
  id: 'supervisor',
  kind: 'bimbingan',
  title: 'Kuota bimbingan',
  description: 'Kelola batas penetapan manual dan lihat mahasiswa bimbingan setiap dosen.',
  limitLabel: 'Batas manual',
  unit: 'mhs',
  emptyTitle: 'Belum ada dosen pembimbing',
  detailBase: '/kaprodi/manajemen-pembimbing/kuota',
  detailLabel: 'Lihat bimbingan',
  scopeNote: (scope) => scopeNotes[scope],
  getSavedLimit: (lecturer) => lecturer.batas_manual ?? null,
  fetchQuotas: fetchSupervisorQuotas,
  queryOptions: supervisorQuotaQueryOptions,
  getReadErrorTitle: (error, scope) => isSupervisorQuotaStageUnavailable(error) ? `Cakupan ${scope} belum tersedia` : undefined,
  saveQuota: saveSupervisorQuota,
  errorMessage: kaprodiFinalisasiKpErrorMessage,
};

export default function KuotaBimbinganPage() {
  return <LecturerQuotaPage settings={settings} />;
}
