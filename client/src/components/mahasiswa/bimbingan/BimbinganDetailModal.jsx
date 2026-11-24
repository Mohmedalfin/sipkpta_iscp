import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BIMBINGAN_QUERY } from '../../../services/realtimeQueries.js';
import { bimbinganHistoryAction, latestBimbinganAttachments } from '../../../utils/bimbinganHistory.js';
import { useToast } from '../../../context/ToastContext.jsx';
import {
  bimbinganErrorMessage,
  downloadBimbinganAttachment,
  fetchBimbinganDetail,
  triggerBlobDownload,
} from '../../../services/bimbinganMahasiswa.js';
import BimbinganStatusBadge from './BimbinganStatusBadge.jsx';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconArrowDownTray,
  IconArrowRight,
  IconArrowUpTray,
  IconCheckCircle,
  IconClock,
  IconClose,
  IconDocumentText,
  IconExclamationTriangle,
  IconPaperClip,
  IconRefresh,
  IconSpinner,
} from '../../common/Icons.jsx';

function formatFullDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return '-';
  }
}

function formatDateTime(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return `${new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      timeZone: 'Asia/Jakarta',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d)} WIB`;
  } catch {
    return '-';
  }
}

function formatFileSize(bytes) {
  if (!bytes || bytes === 0 || bytes === '0') return '0 B';
  const num = Number(bytes);
  if (Number.isNaN(num)) return '-';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${parseFloat((num / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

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

/**
 * Modal Rincian & Linimasa Audit Trail Bimbingan Mahasiswa
 * Didesain ulang mengikuti Modern Academic Administration (SIPKITA visual direction)
 *
 * @param {object} props
 * @param {boolean} props.isOpen - Status visibilitas modal
 * @param {Function} props.onClose - Handler menutup modal
 * @param {number|string} props.pengajuanId - ID Pengajuan KP aktif
 * @param {number|string} props.bimbinganId - ID Sesi Bimbingan
 * @param {Function} [props.onOpenRevision] - Handler membuka form revisi saat PERLU_PERBAIKAN
 * @param {object} [props.supervisor] - Informasi Dosen Pembimbing KP
 * @param {string} [props.topikJudul] - Judul KP mahasiswa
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
  const [downloadingId, setDownloadingId] = useState(null);

  const supervisorData = supervisor?.dosen || supervisor || {};
  const supervisorName = supervisorData.nama_lengkap || supervisorData.nama || `Dosen Pembimbing ${stage}`;
  const supervisorCode = supervisorData.kode_dosen || null;

  // Handle tombol Escape untuk menutup modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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
        {/* ================= 1. HEADER MODAL ================= */}
        <ModalHeader
          titleId="bimbingan-detail-title"
          title={`Detail Bimbingan #${detail?.id || bimbinganId}`}
          badge={detail && <BimbinganStatusBadge status={detail.status_bimbingan} />}
          subtitle={`Kirim ke-${detail?.versi_pengiriman_terakhir || 1} • ${
            detail?.jenis_bimbingan === 'OFFLINE'
              ? formatFullDate(detail?.tanggal_bimbingan)
              : detail?.diajukan_pertama_at
              ? formatDateTime(detail?.diajukan_pertama_at)
              : 'Waktu pengiriman'
          }`}
          onClose={onClose}
        />

        {/* ================= 2. BODY MODAL (SCROLLABLE) ================= */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-4 flex-1">
          {loading ? (
            <div className="space-y-3 py-6 animate-pulse">
              <div className="h-12 rounded-xl bg-slate-100" />
              <div className="h-28 rounded-xl bg-slate-100" />
              <div className="h-36 rounded-xl bg-slate-100" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-5 text-center space-y-2.5">
              <IconExclamationTriangle className="size-6 text-rose-600 mx-auto" />
              <p className="text-xs font-semibold text-rose-900">{error}</p>
              <button
                type="button"
                onClick={() => query.refetch({ cancelRefetch: false })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50 shadow-2xs transition-colors cursor-pointer"
              >
                <IconRefresh className="size-3" />
                <span>Coba Muat Ulang</span>
              </button>
            </div>
          ) : detail ? (
            <>
              {/* ================= METADATA STRIP: COMPACT & CLEAN ================= */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-muted block mb-0.5">Pelaksanaan</span>
                  <span className="font-semibold text-ink">
                    {detail.jenis_bimbingan === 'OFFLINE' ? 'Tatap Muka (Offline)' : 'Daring (Online)'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-muted block mb-0.5">
                    {detail.jenis_bimbingan === 'OFFLINE' ? 'Tanggal Pertemuan' : 'Waktu Pengiriman'}
                  </span>
                  <span
                    className="font-semibold text-ink truncate block"
                    title={
                      detail.jenis_bimbingan === 'OFFLINE'
                        ? formatFullDate(detail.tanggal_bimbingan)
                        : formatDateTime(detail.diajukan_pertama_at)
                    }
                  >
                    {detail.jenis_bimbingan === 'OFFLINE'
                      ? formatFullDate(detail.tanggal_bimbingan)
                      : detail.diajukan_pertama_at
                      ? formatDateTime(detail.diajukan_pertama_at)
                      : '-'}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-muted block mb-0.5">Versi Terakhir</span>
                  <span className="font-semibold text-ink">
                    Kirim ke-{detail.versi_pengiriman_terakhir || 1}
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-muted block mb-0.5">Dosen Pembimbing</span>
                  <span className="font-semibold text-ink truncate block" title={supervisorName}>
                    {supervisorName}
                    {supervisorCode ? ` (${supervisorCode})` : ''}
                  </span>
                </div>
              </div>

              {/* ================= STATUS CALLOUT / FEEDBACK DOSEN ================= */}
              {detail.status_bimbingan === 'PERLU_PERBAIKAN' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5">
                      <IconExclamationTriangle className="size-4.5 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-xs font-bold text-amber-900">
                          Arahan Perbaikan dari Dosen Pembimbing
                        </h3>
                        <p className="text-[11px] text-amber-700 mt-0.5">
                          Sesi bimbingan ini memerlukan perbaikan materi sesuai arahan berikut.
                        </p>
                      </div>
                    </div>

                    {onOpenRevision && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRevision(detail);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
                      >
                        <IconArrowUpTray className="size-3.5" />
                        <span>Kirim Revisi</span>
                      </button>
                    )}
                  </div>

                  {detail.catatan_pembimbing_terakhir && (
                    <div className="rounded-lg bg-white/90 border border-amber-200/80 p-3 text-xs leading-relaxed text-amber-950 whitespace-pre-wrap">
                      {detail.catatan_pembimbing_terakhir}
                    </div>
                  )}
                </div>
              )}

              {detail.status_bimbingan === 'TERVALIDASI' && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <IconCheckCircle className="size-4.5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <h3 className="text-xs font-bold text-emerald-900">
                        Sesi Bimbingan Tervalidasi & Disetujui
                      </h3>
                      {detail.diperiksa_at && (
                        <p className="text-[11px] text-emerald-700 mt-0.5">
                          Divalidasi secara resmi pada {formatDateTime(detail.diperiksa_at)}
                        </p>
                      )}
                    </div>
                  </div>

                  {detail.catatan_pembimbing_terakhir && (
                    <div className="rounded-lg bg-white/90 border border-emerald-200/80 p-3 text-xs leading-relaxed text-emerald-950 whitespace-pre-wrap">
                      <span className="font-semibold block text-emerald-900 mb-0.5 text-[11px]">
                        Catatan Pembimbing:
                      </span>
                      {detail.catatan_pembimbing_terakhir}
                    </div>
                  )}
                </div>
              )}

              {detail.status_bimbingan === 'DITOLAK' && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <IconClose className="size-4.5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <h3 className="text-xs font-bold text-rose-900">
                        Sesi Bimbingan Ditolak
                      </h3>
                      {detail.diperiksa_at && (
                        <p className="text-[11px] text-rose-700 mt-0.5">
                          Ditolak pada {formatDateTime(detail.diperiksa_at)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg bg-white/90 border border-rose-200/80 p-3 text-xs leading-relaxed text-rose-950 whitespace-pre-wrap">
                    <span className="font-semibold block text-rose-900 mb-0.5 text-[11px]">
                      Alasan Penolakan:
                    </span>
                    {detail.catatan_pembimbing_terakhir || (
                      <span className="text-muted italic">Tidak ada catatan alasan penolakan tertulis.</span>
                    )}
                  </div>
                </div>
              )}

              {detail.status_bimbingan === 'MENUNGGU_VALIDASI' && (
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 flex items-start gap-2.5 text-xs text-blue-950">
                  <IconClock className="size-4 text-brand shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-ink">Menunggu Pemeriksaan Dosen Pembimbing</h3>
                    <p className="text-secondary text-xs mt-0.5 leading-relaxed">
                      Catatan bimbingan versi #{detail.versi_pengiriman_terakhir} telah diajukan dan sedang menunggu telaah arahan atau validasi dari pembimbing.
                    </p>
                  </div>
                </div>
              )}

              {/* ================= MATERI BIMBINGAN & LAMPIRAN ================= */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
                {/* Topik KP */}
                {topikJudul && (
                  <div className="pb-3 border-b border-slate-100">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
                      Topik Kerja Praktik
                    </span>
                    <p className="text-xs font-semibold text-ink mt-0.5 leading-snug">
                      {topikJudul}
                    </p>
                  </div>
                )}

                {/* Ringkasan Materi */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink">
                      Ringkasan Materi Konsultasi
                    </span>
                    <span className="text-[11px] font-mono text-muted">
                      {detail.ringkasan ? `${detail.ringkasan.length.toLocaleString('id-ID')} karakter` : 'Kosong'}
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3.5 text-xs text-ink leading-relaxed whitespace-pre-wrap">
                    {detail.ringkasan || (
                      <span className="text-muted italic">Tidak ada catatan ringkasan materi.</span>
                    )}
                  </div>
                </div>

                {/* Berkas Lampiran PDF Terkini */}
                {currentAttachments.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-ink">
                        Berkas Lampiran ({currentAttachments.length})
                      </span>
                      <span className="text-[11px] text-muted">Format PDF</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {currentAttachments.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg border border-slate-200/80 bg-slate-50/30 hover:bg-slate-50 transition-colors text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <IconDocumentText className="size-4 text-rose-500 shrink-0" />
                            <div className="min-w-0">
                              <p
                                className="truncate font-medium text-ink max-w-[160px] sm:max-w-[200px]"
                                title={file.nama_file_asli}
                              >
                                {file.nama_file_asli}
                              </p>
                              <p className="text-[10px] text-muted font-mono">
                                {formatFileSize(file.ukuran_bytes)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(file)}
                            disabled={downloadingId === file.id}
                            title={`Unduh berkas ${file.nama_file_asli}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 px-2 py-1 text-xs font-medium text-secondary transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                          >
                            {downloadingId === file.id ? (
                              <IconSpinner className="size-3 animate-spin" />
                            ) : (
                              <IconArrowDownTray className="size-3" />
                            )}
                            <span className="hidden sm:inline">Unduh</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* ================= LINIMASA RIWAYAT AUDIT TRAIL ================= */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
                    Linimasa Riwayat Bimbingan
                  </h3>
                  <span className="text-[11px] font-mono text-muted">
                    {detail.riwayat?.length || 0} Aktivitas
                  </span>
                </div>

                {detail.riwayat && detail.riwayat.length > 0 ? (
                  <div className="relative pl-5 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                    {detail.riwayat.map((event, idx) => {
                      const isLast = idx === detail.riwayat.length - 1;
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
                                    onClick={() => handleDownloadAttachment(att)}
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
            </>
          ) : null}
        </div>

        {/* ================= 3. FOOTER MODAL ================= */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3 bg-white border-t border-slate-200/80 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer"
          >
            Tutup
          </button>

          {detail?.status_bimbingan === 'PERLU_PERBAIKAN' && onOpenRevision && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRevision(detail);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 active:bg-amber-800 px-4 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <IconArrowUpTray className="size-3.5" />
              <span>Kirim Revisi</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
