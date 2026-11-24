import {
  IconCheckCircle,
  IconClose,
  IconDocumentText,
  IconExclamationTriangle,
  IconUsers,
} from '../../common/Icons.jsx';
import { BIMBINGAN_STATUS } from '../../../services/bimbinganPembimbing.js';

/**
 * Kartu Ringkasan Metrik Antrean Bimbingan Dosen Pembimbing
 * Selaras dengan design system SIPKITA (rounded-[18px], bare icon kiri, monospace counter kanan).
 *
 * @param {object} props
 * @param {object} props.counts - Agregasi hitungan { menunggu, tervalidasi, perbaikan, ditolak, total }
 * @param {string} props.activeFilter - Filter status aktif
 * @param {Function} props.onSelectFilter - Handler pemilihan filter cepat kartu
 * @param {boolean} [props.loading] - State loading
 */
export default function BimbinganKpSummaryCards({
  counts = {
    menunggu: 0,
    tervalidasi: 0,
    perbaikan: 0,
    ditolak: 0,
    total: 0,
  },
  activeFilter = '',
  onSelectFilter,
  loading = false,
}) {
  const cards = [
    {
      id: BIMBINGAN_STATUS.MENUNGGU,
      title: 'Menunggu Validasi',
      desc: 'Catatan bimbingan butuh telaah dosen',
      count: counts.menunggu || 0,
      icon: IconExclamationTriangle,
      iconColor: 'text-amber-500',
      badgeClass: 'bg-amber-500/10 text-amber-700',
      showBeacon: counts.menunggu > 0,
    },
    {
      id: BIMBINGAN_STATUS.VALID,
      title: 'Tervalidasi',
      desc: 'Sesi konsultasi disetujui resmi',
      count: counts.tervalidasi || 0,
      icon: IconCheckCircle,
      iconColor: 'text-emerald-600',
      badgeClass: 'bg-emerald-500/10 text-emerald-700',
    },
    {
      id: BIMBINGAN_STATUS.REVISI,
      title: 'Perlu Perbaikan',
      desc: 'Menunggu revisi dari mahasiswa',
      count: counts.perbaikan || 0,
      icon: IconDocumentText,
      iconColor: 'text-amber-700',
      badgeClass: 'bg-amber-600/10 text-amber-800',
    },
    {
      id: BIMBINGAN_STATUS.DITOLAK,
      title: 'Sesi Ditolak',
      desc: 'Tidak disetujui karena tidak sesuai',
      count: counts.ditolak || 0,
      icon: IconClose,
      iconColor: 'text-rose-600',
      badgeClass: 'bg-rose-500/10 text-rose-700',
    },
    {
      id: BIMBINGAN_STATUS.ALL,
      title: 'Total Bimbingan',
      desc: 'Seluruh sesi tercatat mahasiswa',
      count: counts.total || 0,
      icon: IconUsers,
      iconColor: 'text-brand',
      badgeClass: 'bg-blue-500/10 text-brand',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
      {cards.map((card) => {
        const IconComponent = card.icon;
        const isActive = activeFilter === card.id;

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectFilter && onSelectFilter(isActive && card.id !== BIMBINGAN_STATUS.ALL ? BIMBINGAN_STATUS.ALL : card.id)}
            disabled={loading}
            className={`group text-left rounded-[18px] border bg-white/75 backdrop-blur-sm p-3.5 sm:p-4 shadow-none transition-all duration-200 cursor-pointer disabled:cursor-not-allowed ${
              isActive
                ? 'border-slate-900/30 bg-white/95 ring-1.5 ring-slate-900/15 shadow-xs'
                : 'border-slate-900/[0.08] hover:bg-white hover:border-slate-900/[0.15]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="relative">
                <IconComponent className={`size-5 sm:size-6 shrink-0 ${card.iconColor}`} />
                {card.showBeacon && (
                  <span className="absolute -top-1 -right-1 flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
                  </span>
                )}
              </div>
              <span className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight font-mono">
                {loading ? '-' : card.count}
              </span>
            </div>

            <p className="text-xs font-bold text-ink leading-snug truncate" title={card.title}>
              {card.title}
            </p>
            <p className="mt-0.5 text-[11px] text-muted leading-tight line-clamp-1" title={card.desc}>
              {card.desc}
            </p>
          </button>
        );
      })}
    </div>
  );
}
