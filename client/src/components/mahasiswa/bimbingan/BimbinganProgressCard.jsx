import {
  IconCheckCircle,
  IconClock,
  IconDocumentText,
  IconExclamationTriangle,
} from '../../common/Icons.jsx';
import SummaryMetricContent from '../../common/SummaryMetricContent.jsx';

const metrics = [
  { key: 'tervalidasi', title: 'Tervalidasi', description: 'Disetujui Pembimbing', icon: IconCheckCircle, iconColor: 'text-emerald-600' },
  { key: 'menunggu_validasi', title: 'Menunggu', description: 'Menunggu telaah', icon: IconClock, iconColor: 'text-brand' },
  { key: 'perlu_perbaikan', title: 'Revisi', description: 'Perlu diperbaiki', icon: IconExclamationTriangle, iconColor: 'text-amber-600' },
  { key: 'draft', title: 'Draf', description: 'Belum dikirim', icon: IconDocumentText, iconColor: 'text-muted' },
];

export default function BimbinganProgressCard({ progres }) {
  return (
    <section aria-label="Progres bimbingan">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {metrics.map(({ key, ...metric }) => (
          <div key={key} className="rounded-[18px] border border-slate-900/[0.08] bg-white p-3.5 sm:p-4">
            <SummaryMetricContent {...metric} value={progres?.jumlah?.[key] ?? 0} />
          </div>
        ))}
      </div>
    </section>
  );
}
