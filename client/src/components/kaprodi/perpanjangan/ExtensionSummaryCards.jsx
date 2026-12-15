import SummaryCards from '../SummaryCards.jsx';
import {
  IconAcademicCap, IconBriefcase, IconCheckCircle, IconCube, IconDocumentSearch, IconExclamationTriangle,
} from '../../common/Icons.jsx';

const TOTAL_ICONS = { KP: IconBriefcase, ISCP: IconCube, TA: IconAcademicCap };

/** Kartu ringkasan antrean perpanjangan; `activeFilter` ialah kesiapan aktif atau 'ALL'. */
export default function ExtensionSummaryCards({ summary, activeFilter, onSelectFilter, loading, stage }) {
  const cards = [
    { id: 'PERLU_DIPERIKSA', title: 'Perlu Diperiksa', desc: 'Berkas belum lengkap diperiksa',
      count: summary?.PERLU_DIPERIKSA ?? 0, icon: IconExclamationTriangle, iconColor: 'text-amber-600' },
    { id: 'MENUNGGU_REVIEWER', title: 'Menunggu Reviewer', desc: 'Topik baru belum LAYAK semua',
      count: summary?.MENUNGGU_REVIEWER ?? 0, icon: IconDocumentSearch, iconColor: 'text-brand' },
    { id: 'SIAP_ACC', title: 'Siap ACC', desc: 'Memenuhi semua syarat keputusan',
      count: summary?.SIAP_ACC ?? 0, icon: IconCheckCircle, iconColor: 'text-emerald-600' },
    { id: 'ALL', title: `Total Perpanjangan ${stage}`, desc: `Semua permohonan ${stage} prodi`,
      count: summary?.total ?? 0, icon: TOTAL_ICONS[stage], iconColor: 'text-slate-700' },
  ];
  return <SummaryCards cards={cards} activeFilter={activeFilter} onSelectFilter={onSelectFilter} loading={loading} />;
}
