import { bimbinganHistoryAction } from '../../../utils/bimbinganHistory.js';
import { IconArrowUpTray, IconCheckCircle, IconClock, IconClose, IconExclamationTriangle, IconPaperClip, IconRefresh } from '../../common/Icons.jsx';
import { formatDateTime, formatFileSize } from '../../../utils/bimbinganFormat.js';

const ACTION_CONFIG = {
  KIRIM: {
    label: 'Pengajuan Sesi Bimbingan',
    actor: 'Mahasiswa',
    actorBadge: 'bg-slate-100 text-slate-700 border-slate-200',
    nodeBg: 'bg-slate-500 text-white',
    Icon: IconArrowUpTray,
  },
  KIRIM_REVISI: {
    label: 'Pengiriman Perbaikan Revisi',
    actor: 'Mahasiswa',
    actorBadge: 'bg-slate-100 text-slate-700 border-slate-200',
    nodeBg: 'bg-indigo-600 text-white',
    Icon: IconRefresh,
  },
  VALIDASI: {
    label: 'Bimbingan Tervalidasi',
    actor: 'Dosen Pembimbing',
    actorBadge: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    nodeBg: 'bg-emerald-600 text-white',
    Icon: IconCheckCircle,
  },
  PERBAIKAN: {
    label: 'Arahan Perbaikan Diterbitkan',
    actor: 'Dosen Pembimbing',
    actorBadge: 'bg-amber-50 text-amber-900 border-amber-200/80',
    nodeBg: 'bg-amber-500 text-white',
    Icon: IconExclamationTriangle,
  },
  TOLAK: {
    label: 'Sesi Bimbingan Ditolak',
    actor: 'Dosen Pembimbing',
    actorBadge: 'bg-rose-50 text-rose-800 border-rose-200/80',
    nodeBg: 'bg-rose-600 text-white',
    Icon: IconClose,
  },
};

export default function GuidanceReviewHistory({ riwayatList }) {
  return (
    <div className="p-4 sm:p-5 flex-1">
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
          <IconClock className="size-3 text-muted" />
          Linimasa Riwayat Sesi
        </span>
        <span className="text-[10px] text-muted font-mono">
          {riwayatList.length} peristiwa
        </span>
      </div>

      {riwayatList.length === 0 ? (
        <p className="text-xs text-muted italic text-center py-6">
          Belum ada linimasa peristiwa bimbingan.
        </p>
      ) : (
        <div className="relative pl-5 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
          {riwayatList.map((item) => {
            const actionKey = bimbinganHistoryAction(item);
            const cfg = ACTION_CONFIG[actionKey] || {
              label: item.aksi,
              actor: 'Sistem',
              actorBadge: 'bg-slate-100 text-slate-700 border-slate-200',
              nodeBg: 'bg-slate-500 text-white',
              Icon: IconClock,
            };
            const IconNode = cfg.Icon;

            return (
              <div key={item.id} className="relative group">
                {/* Marker Node Bulat Halus */}
                <span
                  className={`absolute -left-5 top-1 size-4 rounded-full ${cfg.nodeBg} ring-2 ring-white flex items-center justify-center shrink-0`}
                >
                  <IconNode className="size-2.5 text-white" />
                </span>

                {/* Konten Card Peristiwa */}
                <div className="bg-slate-50/60 rounded-xl p-2.5 sm:p-3 border border-slate-100 transition-colors">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-semibold text-xs text-ink">{cfg.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium border ${cfg.actorBadge}`}>
                      {cfg.actor}
                    </span>
                  </div>

                  <div className="text-[10px] text-muted mt-0.5 flex items-center gap-1.5 font-mono">
                    <span>v{item.versi_pengiriman || 1}</span>
                    <span>•</span>
                    <span>{formatDateTime(item.created_at)}</span>
                  </div>

                  {item.catatan && (
                    <div className="mt-1.5 text-xs text-ink/90 bg-white p-2 rounded-lg border border-slate-200/70 leading-relaxed whitespace-pre-wrap font-sans">
                      {item.catatan}
                    </div>
                  )}

                  {item.lampiran_bimbingan && item.lampiran_bimbingan.length > 0 && (
                    <div className="mt-1.5 pt-1.5 border-t border-slate-200/50 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-muted font-medium flex items-center gap-1">
                        <IconPaperClip className="size-2.5" />
                        Lampiran:
                      </span>
                      {item.lampiran_bimbingan.map((file) => (
                        <span
                          key={file.id}
                          className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 text-secondary font-mono truncate max-w-xs"
                          title={file.nama_file_asli}
                        >
                          {file.nama_file_asli} ({formatFileSize(file.ukuran_bytes)})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
