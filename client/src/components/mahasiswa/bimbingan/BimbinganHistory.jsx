import { IconArrowRight, IconPaperClip } from '../../common/Icons.jsx';
import { bimbinganHistoryAction } from '../../../utils/bimbinganHistory.js';
import { formatDateTime, formatFileSize } from '../../../utils/bimbinganFormat.js';

const ACTION_CONFIG = {
  KIRIM: {
    label: 'Pengajuan Catatan Bimbingan',
    actor: 'Mahasiswa',
    dotColor: 'bg-brand',
  },
  KIRIM_REVISI: {
    label: 'Pengiriman Perbaikan Revisi',
    actor: 'Mahasiswa',
    dotColor: 'bg-indigo-600',
  },
  VALIDASI: {
    label: 'Bimbingan Tervalidasi & Disetujui',
    actor: 'Dosen Pembimbing',
    dotColor: 'bg-emerald-600',
  },
  PERBAIKAN: {
    label: 'Arahan Perbaikan Diterbitkan',
    actor: 'Dosen Pembimbing',
    dotColor: 'bg-amber-500',
  },
  TOLAK: {
    label: 'Sesi Bimbingan Ditolak',
    actor: 'Dosen Pembimbing',
    dotColor: 'bg-rose-600',
  },
};

export default function BimbinganHistory({ items, downloadingId, onDownload }) {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
          Linimasa Riwayat Bimbingan
        </h3>
        <span className="text-[11px] font-mono text-muted">
          {items.length} Aktivitas
        </span>
      </div>

      {items.length > 0 ? (
        <div className="relative pl-5 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
          {items.map((event, idx) => {
            const isLast = idx === items.length - 1;
            const config = ACTION_CONFIG[bimbinganHistoryAction(event)] || {
              label: event.aksi,
              actor: 'Sistem',
              dotColor: 'bg-slate-400',
            };

            return (
              <div key={event.id || idx} className="relative flex items-start gap-3 text-xs">
                {/* Minimalist Spine Node */}
                <span
                  className={`size-2.5 rounded-full shrink-0 mt-1 ring-2 ring-white -ml-5 ${
                    config.dotColor || 'bg-slate-400'
                  }`}
                  aria-hidden="true"
                />

                <div className="flex-1 min-w-0 bg-slate-50/60 rounded-lg border border-slate-200/70 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-ink">{config.label}</span>
                      <span className="text-[10px] text-muted font-mono">
                        Kirim ke-{event.versi_pengiriman}
                      </span>
                      <span className="text-[10px] text-secondary">({config.actor})</span>
                      {isLast && (
                        <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.2">
                          Terkini
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-muted">
                      {formatDateTime(event.created_at)}
                    </span>
                  </div>

                  {event.status_sebelum && event.status_sesudah && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                      <span>{event.status_sebelum}</span>
                      <IconArrowRight className="size-2.5 text-slate-400 shrink-0" />
                      <span className="font-semibold text-ink">{event.status_sesudah}</span>
                    </div>
                  )}

                  {event.catatan && (
                    <div className="rounded-md bg-amber-50/80 border border-amber-200/70 p-2.5 text-xs text-amber-950 leading-relaxed">
                      <span className="font-semibold block text-amber-900 mb-0.5 text-[11px]">
                        Catatan & Arahan Pembimbing:
                      </span>
                      <p className="italic whitespace-pre-wrap">{event.catatan}</p>
                    </div>
                  )}

                  {event.ringkasan_snapshot && (
                    <div className="rounded-md bg-white border border-slate-200/70 p-2.5 text-xs text-secondary leading-relaxed">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-0.5">
                        Snapshot Ringkasan (Kirim ke-{event.versi_pengiriman}):
                      </span>
                      <p className="line-clamp-2 hover:line-clamp-none whitespace-pre-wrap transition-all">
                        {event.ringkasan_snapshot}
                      </p>
                    </div>
                  )}

                  {event.lampiran_bimbingan && event.lampiran_bimbingan.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {event.lampiran_bimbingan.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => onDownload(att)}
                          disabled={downloadingId === att.id}
                          title={`Unduh berkas ${att.nama_file_asli}`}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white hover:bg-slate-50 px-2 py-1 text-[11px] text-secondary hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <IconPaperClip className="size-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[150px] font-medium">
                            {att.nama_file_asli}
                          </span>
                          <span className="text-[10px] text-muted font-mono">
                            ({formatFileSize(att.ukuran_bytes)})
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted italic text-center py-4">
          Belum ada riwayat aktivitas yang tercatat untuk sesi bimbingan ini.
        </p>
      )}
    </div>
  );
}
