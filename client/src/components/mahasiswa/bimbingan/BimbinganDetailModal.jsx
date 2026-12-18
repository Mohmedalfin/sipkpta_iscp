import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BIMBINGAN_QUERY } from '../../../services/realtimeQueries.js';
import { latestBimbinganAttachments } from '../../../utils/bimbinganHistory.js';
import { useToast } from '../../../context/ToastContext.jsx';
import {
  bimbinganErrorMessage,
  guidanceTopicLabel,
  downloadBimbinganAttachment,
  fetchBimbinganDetail,
  triggerBlobDownload,
} from '../../../services/bimbinganMahasiswa.js';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import { formatFullDate, formatDateTime } from '../../../utils/bimbinganFormat.js';
import BimbinganHistory from '../../common/BimbinganHistory.jsx';
import BimbinganDetailMaterial from './BimbinganDetailMaterial.jsx';
import { BimbinganAttachmentList, BimbinganSessionInfo } from './BimbinganDetailSidebar.jsx';
import BimbinganStatusBadge from '../../common/BimbinganStatusBadge.jsx';
import ContentState from '../../common/ContentState.jsx';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import ModalHeader from '../../common/ModalHeader.jsx';
import { IconArrowUpTray, IconCheckCircle, IconClock, IconClose } from '../../common/Icons.jsx';

/**
 * Modal Rincian & Linimasa Audit Trail Bimbingan Mahasiswa
 * Didesain ulang mengikuti Modern Academic Administration (SIPKITA visual direction)
 *
 * @param {object} props
 * @param {boolean} props.isOpen - Status visibilitas modal
 * @param {Function} props.onClose - Handler menutup modal
 * @param {number|string} props.pengajuanId - ID pengajuan aktif
 * @param {number|string} props.bimbinganId - ID Sesi Bimbingan
 * @param {Function} [props.onOpenRevision] - Handler membuka form revisi saat PERLU_PERBAIKAN
 * @param {object} [props.supervisor] - Informasi Dosen Pembimbing
 * @param {string} [props.topikJudul] - Judul penelitian mahasiswa
 */
export default function BimbinganDetailModal({
  isOpen,
  onClose,
  pengajuanId,
  bimbinganId,
  onOpenRevision,
  supervisor = null,
  topikJudul = '',
}) {
  const stage = useAcademicStage();
  const stageLabel = guidanceTopicLabel(stage);
  const toast = useToast();
  const modalRef = useRef(null);

  const query = useQuery({
    queryKey: [BIMBINGAN_QUERY.detail, pengajuanId, bimbinganId, stage],
    enabled: Boolean(isOpen && pengajuanId && bimbinganId),
    queryFn: ({ signal }) => fetchBimbinganDetail(pengajuanId, bimbinganId, { signal, stage }),
  });
  const detail = query.data;
  const loading = query.isPending;
  const error = query.error ? bimbinganErrorMessage(query.error, 'Gagal memuat rincian bimbingan.', stage) : '';
  const retry = () => query.refetch({ cancelRefetch: false });
  const [downloadingId, setDownloadingId] = useState(null);

  const supervisorData = supervisor?.dosen || supervisor || {};
  const supervisorName = supervisorData.nama_lengkap || supervisorData.nama || `Dosen Pembimbing ${stage}`;
  const supervisorCode = supervisorData.kode_dosen || null;

  useFocusTrap(modalRef, isOpen, onClose);

  if (!isOpen) return null;

  // Handler unduh berkas lampiran PDF
  const handleDownloadAttachment = async (lampiran) => {
    if (downloadingId) return;
    setDownloadingId(lampiran.id);

    try {
      const blob = await downloadBimbinganAttachment(pengajuanId, bimbinganId, lampiran.id, stage);
      triggerBlobDownload(blob, lampiran.nama_file_asli || `lampiran-bimbingan-${lampiran.id}.pdf`);
      toast.success(`Berkas ${lampiran.nama_file_asli} berhasil diunduh.`);
    } catch (err) {
      toast.error(bimbinganErrorMessage(err, 'Gagal mengunduh berkas lampiran.', stage));
    } finally {
      setDownloadingId(null);
    }
  };

  const currentAttachments = latestBimbinganAttachments(detail);
  const offline = detail?.jenis_bimbingan === 'OFFLINE';
  const version = detail?.versi_pengiriman_terakhir || 1;
  const canRevise = detail?.status_bimbingan === 'PERLU_PERBAIKAN' && onOpenRevision;
  const reviseNow = () => { onClose(); onOpenRevision(detail); };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-xs animate-modal-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bimbingan-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-4xl max-h-[90vh] rounded-[22px] bg-white flex flex-col overflow-hidden shadow-2xl text-ink"
      >
        <ModalHeader
          titleId="bimbingan-detail-title"
          title={`Detail Bimbingan #${detail?.id || bimbinganId}`}
          badge={detail && <BimbinganStatusBadge status={detail.status_bimbingan} />}
          subtitle={`Kirim ke-${version} • ${
            offline ? formatFullDate(detail?.tanggal_bimbingan)
              : detail?.diajukan_pertama_at ? formatDateTime(detail?.diajukan_pertama_at) : 'Waktu pengiriman'
          }`}
          onClose={onClose}
        />

        <div className="flex-1 overflow-y-auto bg-canvas p-4 sm:p-5">
          {query.isRefetchError && <div className="mb-4"><ErrorBanner title="Gagal Menyegarkan Rincian Bimbingan" message={error} onRetry={retry} retrying={query.isFetching} /></div>}
          {loading ? (
            <div className="space-y-3 py-6 animate-pulse">
              <div className="h-12 rounded-xl bg-slate-100" />
              <div className="h-28 rounded-xl bg-slate-100" />
              <div className="h-36 rounded-xl bg-slate-100" />
            </div>
          ) : query.isLoadingError ? (
            <div className="py-6"><ContentState error title="Gagal Memuat Rincian Bimbingan" description={error} onAction={retry} busy={query.isFetching} /></div>
          ) : detail ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="min-w-0 space-y-4">
                <StatusNotice detail={detail} version={version} />
                <BimbinganDetailMaterial summary={detail.ringkasan} topic={topikJudul} stageLabel={stageLabel} />
                <BimbinganHistory items={detail.riwayat ?? []} downloadingId={downloadingId}
                  onDownload={handleDownloadAttachment} />
              </div>
              <aside className="min-w-0 space-y-4 lg:sticky lg:top-0 lg:self-start">
                <BimbinganSessionInfo
                  mode={offline ? 'Tatap muka (offline)' : 'Daring (online)'}
                  dateLabel={offline
                    ? { label: 'Tanggal pertemuan', value: formatFullDate(detail.tanggal_bimbingan) }
                    : { label: 'Waktu pengiriman', value: detail.diajukan_pertama_at ? formatDateTime(detail.diajukan_pertama_at) : '-' }}
                  version={version} supervisorName={supervisorName} supervisorCode={supervisorCode} />
                <BimbinganAttachmentList files={currentAttachments} downloadingId={downloadingId}
                  onDownload={handleDownloadAttachment} />
              </aside>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-white px-5 py-3 sm:px-6">
          <button type="button" onClick={onClose}
            className="cursor-pointer rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-secondary transition-colors hover:bg-slate-50 hover:text-ink">
            Tutup
          </button>
          {canRevise && (
            <button type="button" onClick={reviseNow}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-pressed">
              <IconArrowUpTray className="size-4" />
              <span>Kirim revisi</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const NOTICE_TONE = {
  TERVALIDASI: { icon: IconCheckCircle, box: 'border-emerald-200 bg-emerald-50/70', iconClass: 'text-emerald-700', title: 'text-emerald-950', sub: 'text-emerald-800' },
  DITOLAK: { icon: IconClose, box: 'border-rose-200 bg-rose-50/70', iconClass: 'text-rose-700', title: 'text-rose-950', sub: 'text-rose-800' },
  MENUNGGU_VALIDASI: { icon: IconClock, box: 'border-blue-200 bg-blue-50/60', iconClass: 'text-brand', title: 'text-ink', sub: 'text-secondary' },
};

/** Ringkasan status satu baris. Status "Perlu perbaikan" sengaja tanpa banner: arahan tampil di riwayat. */
function StatusNotice({ detail, version }) {
  const tone = NOTICE_TONE[detail.status_bimbingan];
  if (!tone) return null;
  const Icon = tone.icon;
  const checkedAt = detail.diperiksa_at ? formatDateTime(detail.diperiksa_at) : null;
  const copy = {
    TERVALIDASI: ['Sesi bimbingan tervalidasi', checkedAt && `Divalidasi resmi oleh pembimbing pada ${checkedAt}`],
    DITOLAK: ['Sesi bimbingan ditolak', checkedAt && `Ditolak pada ${checkedAt}`],
    MENUNGGU_VALIDASI: ['Menunggu pemeriksaan Dosen Pembimbing',
      `Catatan bimbingan kirim ke-${version} sedang menunggu telaah atau validasi pembimbing.`],
  }[detail.status_bimbingan];
  return (
    <section className={`flex items-start gap-3 rounded-xl border p-4 ${tone.box}`}>
      <Icon className={`mt-0.5 size-5 shrink-0 ${tone.iconClass}`} />
      <div className="min-w-0">
        <h3 className={`text-sm font-semibold ${tone.title}`}>{copy[0]}</h3>
        {copy[1] && <p className={`mt-0.5 text-xs ${tone.sub}`}>{copy[1]}</p>}
      </div>
    </section>
  );
}
