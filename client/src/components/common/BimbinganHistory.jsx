import { IconClock, IconPaperClip } from './Icons.jsx';
import { bimbinganHistoryAction } from '../../utils/bimbinganHistory.js';
import { formatDateTime, formatFileSize } from '../../utils/bimbinganFormat.js';
import { DetailCard, Quote, StatusTransition } from './BimbinganDetailParts.jsx';

const ACTION_CONFIG = {
  KIRIM: { label: 'Pengajuan catatan bimbingan', actor: 'Mahasiswa' },
  KIRIM_REVISI: { label: 'Pengiriman perbaikan revisi', actor: 'Mahasiswa' },
  VALIDASI: { label: 'Bimbingan tervalidasi & disetujui', actor: 'Dosen Pembimbing' },
  PERBAIKAN: { label: 'Arahan perbaikan diterbitkan', actor: 'Dosen Pembimbing' },
  TOLAK: { label: 'Sesi bimbingan ditolak', actor: 'Dosen Pembimbing' },
};

function AttachmentChip({ file, downloading, onDownload }) {
  const content = (
    <>
      <IconPaperClip className="size-3.5 shrink-0 text-muted" />
      <span className="truncate font-medium text-ink">{file.nama_file_asli}</span>
      <span className="shrink-0 tabular-nums text-muted">{formatFileSize(file.ukuran_bytes)}</span>
    </>
  );
  const base = 'inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line bg-white px-2 py-1 text-xs text-secondary';
  if (!onDownload) return <span className={base} title={file.nama_file_asli}>{content}</span>;
  return (
    <button type="button" onClick={() => onDownload(file)} disabled={downloading} title={`Unduh berkas ${file.nama_file_asli}`}
      className={`${base} cursor-pointer hover:text-ink disabled:cursor-not-allowed disabled:opacity-50`}>
      {content}
    </button>
  );
}

function HistoryEvent({ event, isLatest, downloadingId, onDownload }) {
  const config = ACTION_CONFIG[bimbinganHistoryAction(event)] ?? { label: event.aksi, actor: 'Sistem' };
  const byStudent = config.actor === 'Mahasiswa';
  return (
    <li className="relative pb-5 pl-7 last:pb-0">
      <span aria-hidden="true" className="absolute top-1.5 left-0 grid size-4.5 place-items-center rounded-full bg-white ring-4 ring-white">
        <span className={`size-2.5 rounded-full ${isLatest ? 'bg-brand' : 'bg-slate-300'}`} />
      </span>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="text-sm font-semibold text-ink">
          {config.label}
          {isLatest && <span className="ml-2 rounded bg-brand-soft px-1.5 py-px align-middle text-[10px] font-semibold text-brand-pressed">Terkini</span>}
        </p>
        <time className="shrink-0 text-xs tabular-nums text-muted">{formatDateTime(event.created_at)}</time>
      </div>
      <p className="mt-0.5 text-xs text-secondary">
        {config.actor}{byStudent && event.versi_pengiriman ? ` · Kirim ke-${event.versi_pengiriman}` : ''}
      </p>
      <div className="mt-2 space-y-2">
        {event.status_sebelum && event.status_sesudah && (
          <StatusTransition from={event.status_sebelum} to={event.status_sesudah} />
        )}
        {event.catatan && (
          <Quote label="Catatan pembimbing" tone={config.label.startsWith('Arahan perbaikan') ? 'note' : 'neutral'}>
            {event.catatan}
          </Quote>
        )}
        {event.ringkasan_snapshot && <Quote label="Ringkasan yang dikirim">{event.ringkasan_snapshot}</Quote>}
        {event.lampiran_bimbingan?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {event.lampiran_bimbingan.map((file) => (
              <AttachmentChip key={file.id} file={file} downloading={downloadingId === file.id} onDownload={onDownload} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

export default function BimbinganHistory({ items, downloadingId, onDownload, title = 'Riwayat bimbingan', bare = false }) {
  // Server mengurutkan lama → baru; tampilkan aktivitas terbaru di atas.
  const ordered = [...items].reverse();
  return (
    <DetailCard icon={IconClock} title={title} bare={bare} meta={`${items.length} aktivitas`}>
      {items.length > 0 ? (
        <ol className="relative mt-4 before:absolute before:top-2 before:bottom-2 before:left-2 before:w-px before:bg-line">
          {ordered.map((event, index) => (
            <HistoryEvent key={event.id ?? index} event={event} isLatest={index === 0}
              downloadingId={downloadingId} onDownload={onDownload} />
          ))}
        </ol>
      ) : (
        <p className="py-4 text-center text-xs text-muted italic">
          Belum ada riwayat aktivitas yang tercatat untuk sesi bimbingan ini.
        </p>
      )}
    </DetailCard>
  );
}
