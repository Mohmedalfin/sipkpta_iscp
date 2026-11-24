import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import useSupervisorBimbinganAttachment from '../../../hooks/useSupervisorBimbinganAttachment.js';
import { BIMBINGAN_SUPERVISOR_QUERY } from '../../../services/realtimeQueries.js';
import { useToast } from '../../../context/ToastContext.jsx';
import ModalHeader from '../../common/ModalHeader.jsx';
import PdfPreview from '../../common/PdfPreview.jsx';
import BimbinganStatusBadge from '../../mahasiswa/bimbingan/BimbinganStatusBadge.jsx';
import { bimbinganHistoryAction, latestBimbinganAttachments } from '../../../utils/bimbinganHistory.js';
import {
  BIMBINGAN_STATUS,
  DECISION_STATUS,
  bimbinganSupervisorErrorMessage,
  fetchSupervisorBimbinganDetail,
  submitSupervisorDecision,
  triggerBlobDownload,
} from '../../../services/bimbinganPembimbing.js';
import {
  IconArrowDownTray,
  IconArrowUpTray,
  IconCheckCircle,
  IconClock,
  IconClose,
  IconDocumentText,
  IconExclamationCircle,
  IconExclamationTriangle,
  IconPaperClip,
  IconRefresh,
  IconSpinner,
} from '../../common/Icons.jsx';

function formatShortDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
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

function getInitials(name) {
  if (!name) return 'M';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const ACTION_CONFIG = {
  KIRIM: {
    label: 'Pengajuan Sesi Bimbingan',
    actor: 'Mahasiswa',
    actorBadge: 'bg-slate-100 text-slate-700 border-slate-200',
    nodeBg: 'bg-slate-500 text-white',
    nodeRing: 'ring-slate-100',
    Icon: IconArrowUpTray,
  },
  KIRIM_REVISI: {
    label: 'Pengiriman Perbaikan Revisi',
    actor: 'Mahasiswa',
    actorBadge: 'bg-slate-100 text-slate-700 border-slate-200',
    nodeBg: 'bg-indigo-600 text-white',
    nodeRing: 'ring-indigo-100',
    Icon: IconRefresh,
  },
  VALIDASI: {
    label: 'Bimbingan Tervalidasi',
    actor: 'Dosen Pembimbing',
    actorBadge: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    nodeBg: 'bg-emerald-600 text-white',
    nodeRing: 'ring-emerald-100',
    Icon: IconCheckCircle,
  },
  PERBAIKAN: {
    label: 'Arahan Perbaikan Diterbitkan',
    actor: 'Dosen Pembimbing',
    actorBadge: 'bg-amber-50 text-amber-900 border-amber-200/80',
    nodeBg: 'bg-amber-500 text-white',
    nodeRing: 'ring-amber-100',
    Icon: IconExclamationTriangle,
  },
  TOLAK: {
    label: 'Sesi Bimbingan Ditolak',
    actor: 'Dosen Pembimbing',
    actorBadge: 'bg-rose-50 text-rose-800 border-rose-200/80',
    nodeBg: 'bg-rose-600 text-white',
    nodeRing: 'ring-rose-100',
    Icon: IconClose,
  },
};

/**
 * Modal Telaah & Keputusan Bimbingan KP Dosen Pembimbing
 * Desain modern, minimalis, dan minim gangguan visual
 *
 * @param {object} props
 * @param {boolean} props.isOpen - Status visibilitas modal
 * @param {Function} props.onClose - Handler menutup modal
 * @param {object} props.sessionItem - Data sesi dari baris tabel list
 * @param {Function} [props.onDecisionSuccess] - Callback saat keputusan berhasil disimpan
 */
export default function BimbinganKpReviewModal({
  isOpen,
  onClose,
  sessionItem,
  onDecisionSuccess,
}) {
  const stage = useAcademicStage();
  const toast = useToast();
  const modalRef = useRef(null);

  const bimbinganId = sessionItem?.id;

  // 1. Query Data Detail Sesi + Riwayat Audit Trail
  const query = useQuery({
    queryKey: [BIMBINGAN_SUPERVISOR_QUERY.detail, sessionItem?.pengajuan_id, bimbinganId, stage],
    enabled: Boolean(isOpen && bimbinganId),
    queryFn: ({ signal }) => fetchSupervisorBimbinganDetail(bimbinganId, { signal, stage }),
  });

  const detail = query.data;
  const loading = query.isPending;
  const error = query.error
    ? bimbinganSupervisorErrorMessage(query.error, 'Gagal memuat rincian bimbingan.')
    : '';

  // 2. State Tab Mobile & Lampiran
  const [mobileTab, setMobileTab] = useState('materi'); // 'materi' | 'keputusan'
  const [preferredAttachmentId, setPreferredAttachmentId] = useState(null);

  // 3. State Formulir Keputusan Pembimbing
  const [decision, setDecision] = useState(DECISION_STATUS.VALID);
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [reviewedVersion, setReviewedVersion] = useState(null);
  const submitInFlight = useRef(false);
  const currentVersion = detail?.versi_pengiriman_terakhir;
  const isReviewCurrent = Number.isSafeInteger(currentVersion) && currentVersion > 0 &&
    currentVersion === reviewedVersion;

  // Identitas Mahasiswa & Pengajuan dari sessionItem fallback
  const mahasiswa =
    sessionItem?.pengajuan?.mahasiswa ||
    detail?.pengajuan?.mahasiswa ||
    {};
  const versiTopik =
    sessionItem?.pengajuan?.versi_topik ||
    detail?.pengajuan?.versi_topik ||
    {};

  const attachments = latestBimbinganAttachments(detail);
  const selectedAttachmentId = attachments.find((attachment) => attachment.id === preferredAttachmentId)?.id ??
    attachments[0]?.id;
  const pdfState = useSupervisorBimbinganAttachment(bimbinganId, error ? null : selectedAttachmentId);

  useEffect(() => {
    if (!Number.isSafeInteger(currentVersion) || currentVersion < 1) return;
    setReviewedVersion((previous) => previous ?? currentVersion);
  }, [currentVersion]);

  function reviewCurrentVersion() {
    setReviewedVersion(currentVersion);
    setDecision(DECISION_STATUS.VALID);
    setCatatan('');
    setSubmitError('');
    setMobileTab('materi');
  }

  // Keyboard shortcut: Escape untuk menutup modal
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !submitInFlight.current) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock scroll background saat modal aktif
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  // Handler Submit Keputusan Pembimbing
  async function handleSubmitDecision(e) {
    e.preventDefault();
    if (submitInFlight.current || error || !detail?.boleh_validasi || !isReviewCurrent) return;
    setSubmitError('');

    const trimmedCatatan = catatan.trim();

    // Validasi catatan wajib untuk Perlu Perbaikan atau Ditolak
    if (decision === DECISION_STATUS.REVISI && !trimmedCatatan) {
      setSubmitError('Catatan revisi wajib diisi agar mahasiswa mengetahui bagian apa yang harus diperbaiki.');
      return;
    }
    if (decision === DECISION_STATUS.DITOLAK && !trimmedCatatan) {
      setSubmitError('Alasan penolakan wajib diisi untuk memberikan penjelasan kepada mahasiswa.');
      return;
    }

    submitInFlight.current = true;
    try {
      setSubmitting(true);
      await submitSupervisorDecision(bimbinganId, {
        hasil: decision,
        catatan: trimmedCatatan || undefined,
        expected_versi_pengiriman: reviewedVersion,
      }, stage);

      toast.success(
        decision === DECISION_STATUS.VALID
          ? 'Sesi bimbingan berhasil divalidasi dan disetujui.'
          : decision === DECISION_STATUS.REVISI
          ? 'Arahan perbaikan berhasil dikirimkan ke mahasiswa.'
          : 'Sesi bimbingan berhasil ditolak.'
      );

      onDecisionSuccess?.();
      onClose();
    } catch (err) {
      const msg = bimbinganSupervisorErrorMessage(err, 'Gagal menyimpan keputusan bimbingan.');
      if (err.response?.status === 409) void query.refetch({ cancelRefetch: false });
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  }

  if (!isOpen) return null;

  const currentStatus = detail?.status_bimbingan || sessionItem?.status_bimbingan;
  const isPendingReview = currentStatus === BIMBINGAN_STATUS.MENUNGGU;
  const riwayatList = detail?.riwayat || [];
  const sessionJenis = detail?.jenis_bimbingan || sessionItem?.jenis_bimbingan;
  const jenisLabel = sessionJenis === 'ONLINE' ? 'Daring (Online)' : 'Tatap Muka (Offline)';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-7xl 2xl:max-w-screen-2xl h-[94vh] sm:h-[92vh] max-h-[920px] 2xl:max-h-[980px] bg-white rounded-[20px] sm:rounded-[24px] shadow-2xl flex flex-col overflow-hidden text-slate-800"
      >
        {/* ================= 1. HEADER MODAL ================= */}
        <ModalHeader
          titleId="review-modal-title"
          title={
            <span className="inline-flex items-center gap-2 sm:gap-2.5">
              <span className="size-7 sm:size-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center text-white font-bold text-[11px] sm:text-xs shrink-0 select-none">
                {getInitials(mahasiswa.nama_lengkap)}
              </span>
              <span className="truncate">
                {mahasiswa.nama_lengkap || 'Mahasiswa Bimbingan'}
              </span>
              {mahasiswa.nim && (
                <span className="text-xs text-blue-100/90 font-mono font-normal">
                  ({mahasiswa.nim})
                </span>
              )}
            </span>
          }
          subtitle={`Kirim ke-${detail?.versi_pengiriman_terakhir || sessionItem?.versi_pengiriman_terakhir || 1} • ${formatShortDate(detail?.tanggal_bimbingan || sessionItem?.tanggal_bimbingan)} (${jenisLabel})`}
          badge={<BimbinganStatusBadge status={currentStatus} />}
          onClose={onClose}
          disabled={submitting}
        />

        {/* ================= 2. MOBILE TAB SELECTOR (lg:hidden) ================= */}
        <div className="flex lg:hidden bg-slate-50 border-b border-slate-900/[0.08] px-4 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setMobileTab('materi')}
            className={`flex-1 py-2.5 font-bold text-center border-b-2 transition-colors cursor-pointer ${
              mobileTab === 'materi'
                ? 'border-brand text-brand bg-white'
                : 'border-transparent text-secondary hover:text-ink'
            }`}
          >
            Materi & Dokumen ({attachments.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('keputusan')}
            className={`flex-1 py-2.5 font-bold text-center border-b-2 transition-colors cursor-pointer ${
              mobileTab === 'keputusan'
                ? 'border-brand text-brand bg-white'
                : 'border-transparent text-secondary hover:text-ink'
            }`}
          >
            Keputusan & Riwayat
          </button>
        </div>

        {/* ================= 3. WORKSPACE CONTAINER (DUAL-PANE) ================= */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-slate-50/40">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2.5 p-8">
              <IconSpinner className="size-7 text-brand animate-spin" />
              <p className="text-xs text-secondary font-medium">Memuat rincian sesi bimbingan…</p>
            </div>
          ) : error ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <IconExclamationCircle className="size-9 text-danger mb-2" />
              <p className="text-sm font-bold text-ink">Gagal Memuat Rincian Bimbingan</p>
              <p className="text-xs text-secondary mt-1 max-w-md">{error}</p>
              <button
                type="button"
                onClick={() => query.refetch()}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer"
              >
                <IconRefresh className="size-3.5" />
                <span>Coba Lagi</span>
              </button>
            </div>
          ) : (
            <>
              {/* ------------ LEFT PANE: MATERI & BERKAS LAMPIRAN PDF ------------ */}
              <section
                className={`flex-1 lg:flex-none min-h-0 h-full w-full lg:w-[56%] xl:w-[58%] flex flex-col border-b lg:border-b-0 lg:border-r border-slate-900/[0.08] bg-white overflow-hidden ${
                  mobileTab === 'keputusan' ? 'hidden lg:flex' : 'flex'
                }`}
              >
                {/* Konteks Topik KP & Ringkasan Materi */}
                <div className="p-4 border-b border-slate-900/[0.08] bg-slate-50/50 shrink-0 space-y-2.5">
                  {versiTopik?.judul_penelitian && (
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted shrink-0 mt-0.5">
                        Topik {stage}:
                      </span>
                      <p className="text-xs font-semibold text-ink leading-relaxed">
                        {versiTopik.judul_penelitian}
                      </p>
                    </div>
                  )}

                  <div className="bg-white rounded-xl p-3 border border-slate-900/[0.06] shadow-2xs">
                    <div className="flex items-center justify-between gap-2 mb-1 text-[11px]">
                      <span className="font-semibold text-secondary flex items-center gap-1.5">
                        <IconDocumentText className="size-3.5 text-muted" />
                        Ringkasan Materi Konsultasi
                      </span>
                      <span className="text-[10px] text-muted">
                        {detail?.ringkasan?.length || 0} karakter
                      </span>
                    </div>
                    <p className="text-xs text-ink/90 whitespace-pre-wrap leading-relaxed max-h-24 overflow-y-auto">
                      {detail?.ringkasan || (
                        <span className="italic text-muted">Tidak ada catatan ringkasan materi.</span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Subheader Berkas Lampiran PDF */}
                <div className="px-4 py-2 border-b border-slate-900/[0.08] bg-white flex items-center justify-between gap-3 shrink-0 flex-wrap min-h-[42px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-secondary flex items-center gap-1">
                      <IconPaperClip className="size-3.5 text-muted shrink-0" />
                      Lampiran ({attachments.length}):
                    </span>
                    {attachments.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto max-w-md py-0.5">
                        {attachments.map((att, idx) => (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setPreferredAttachmentId(att.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 border ${
                              selectedAttachmentId === att.id
                                ? 'bg-slate-900 text-white border-slate-900 font-semibold shadow-2xs'
                                : 'bg-slate-100 hover:bg-slate-200/80 text-secondary border-slate-200 font-medium'
                            }`}
                          >
                            <span>Berkas #{idx + 1}</span>
                            <span className="text-[10px] opacity-75">({formatFileSize(att.ukuran_bytes)})</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {pdfState.blob && (
                    <button
                      type="button"
                      onClick={() => triggerBlobDownload(pdfState.blob, pdfState.filename)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/10 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer shadow-2xs shrink-0"
                      title="Unduh berkas PDF ini"
                    >
                      <IconArrowDownTray className="size-3 text-muted" />
                      <span>Unduh PDF</span>
                    </button>
                  )}
                </div>

                {/* Penampil PDF Canvas Previewer */}
                <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 bg-slate-100/60">
                  {attachments.length === 0 ? (
                    <div className="h-full min-h-56 flex flex-col items-center justify-center p-6 text-center rounded-xl border border-dashed border-slate-200 bg-white">
                      <div className="size-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                        <IconPaperClip className="size-5" />
                      </div>
                      <p className="text-xs font-bold text-ink">Tidak Ada Berkas Lampiran</p>
                      <p className="text-[11px] text-muted max-w-sm mt-1">
                        Sesi konsultasi ini tidak menyertakan dokumen PDF. Telaah dapat dilakukan berdasarkan catatan materi di atas.
                      </p>
                    </div>
                  ) : pdfState.loading ? (
                    <div className="flex h-full min-h-56 items-center justify-center gap-2 text-xs text-muted">
                      <IconSpinner className="size-5 animate-spin text-brand" />
                      <span>Memuat pratinjau dokumen…</span>
                    </div>
                  ) : pdfState.error ? (
                    <div className="h-full min-h-56 flex flex-col items-center justify-center p-6 text-center rounded-xl border border-slate-200 bg-white">
                      <IconExclamationTriangle className="size-7 text-amber-500 mb-2" />
                      <p className="text-xs font-bold text-ink">Pratinjau PDF Gagal Dimuat</p>
                      <p className="text-[11px] text-muted mt-1 max-w-sm">{pdfState.error}</p>
                    </div>
                  ) : pdfState.url ? (
                    <PdfPreview url={pdfState.url} title={pdfState.filename} />
                  ) : null}
                </div>
              </section>

              {/* ------------ RIGHT PANE: KEPUTUSAN & RIWAYAT LINIMASA ------------ */}
              <section
                className={`flex-1 min-h-0 h-full flex flex-col bg-white overflow-y-auto ${
                  mobileTab === 'materi' ? 'hidden lg:flex' : 'flex'
                }`}
              >
                {/* 1. SEKSI FORM KEPUTUSAN DOSEN */}
                <div className="p-4 sm:p-5 border-b border-slate-900/[0.08]">
                  <div className="mb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Keputusan Telaah
                    </span>
                  </div>

                  {submitError && (
                    <div className="mb-3.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                      <IconExclamationCircle className="size-4 shrink-0 mt-0.5" />
                      <span className="flex-1">{submitError}</span>
                    </div>
                  )}

                  {isPendingReview && reviewedVersion !== null && !isReviewCurrent && (
                    <div role="status" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                      Materi berubah ke versi {currentVersion}. Tinjau kembali sebelum mengirim keputusan.
                      <button type="button" className="block mt-1 font-semibold underline" onClick={reviewCurrentVersion}>
                        Tinjau versi terbaru
                      </button>
                    </div>
                  )}

                  {isPendingReview ? (
                    <form onSubmit={handleSubmitDecision} className="space-y-3.5">
                      {/* Kartu Pilihan Keputusan Modern & Bersih */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {/* 1. Validasi / Setujui */}
                        <label
                          className={`flex flex-col p-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                            decision === DECISION_STATUS.VALID
                              ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 ring-1 ring-emerald-500'
                              : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="supervisor-decision"
                            value={DECISION_STATUS.VALID}
                            checked={decision === DECISION_STATUS.VALID}
                            onChange={() => setDecision(DECISION_STATUS.VALID)}
                            className="sr-only"
                          />
                          <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-800">
                            <IconCheckCircle className="size-3.5 shrink-0 text-emerald-600" />
                            <span>Setujui</span>
                          </div>
                          <p className="text-[10px] text-emerald-900/80 mt-0.5 leading-snug">
                            Sesi sah & tervalidasi
                          </p>
                        </label>

                        {/* 2. Perlu Perbaikan */}
                        <label
                          className={`flex flex-col p-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                            decision === DECISION_STATUS.REVISI
                              ? 'border-amber-500 bg-amber-50/50 text-amber-950 ring-1 ring-amber-400'
                              : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="supervisor-decision"
                            value={DECISION_STATUS.REVISI}
                            checked={decision === DECISION_STATUS.REVISI}
                            onChange={() => setDecision(DECISION_STATUS.REVISI)}
                            className="sr-only"
                          />
                          <div className="flex items-center gap-1.5 font-bold text-xs text-amber-800">
                            <IconExclamationTriangle className="size-3.5 shrink-0 text-amber-600" />
                            <span>Perbaikan</span>
                          </div>
                          <p className="text-[10px] text-amber-900/80 mt-0.5 leading-snug">
                            Minta revisi mahasiswa
                          </p>
                        </label>

                        {/* 3. Tolak Sesi */}
                        <label
                          className={`flex flex-col p-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                            decision === DECISION_STATUS.DITOLAK
                              ? 'border-rose-500 bg-rose-50/50 text-rose-950 ring-1 ring-rose-400'
                              : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="supervisor-decision"
                            value={DECISION_STATUS.DITOLAK}
                            checked={decision === DECISION_STATUS.DITOLAK}
                            onChange={() => setDecision(DECISION_STATUS.DITOLAK)}
                            className="sr-only"
                          />
                          <div className="flex items-center gap-1.5 font-bold text-xs text-rose-800">
                            <IconClose className="size-3.5 shrink-0 text-rose-600" />
                            <span>Tolak Sesi</span>
                          </div>
                          <p className="text-[10px] text-rose-900/80 mt-0.5 leading-snug">
                            Sesi tidak diakui
                          </p>
                        </label>
                      </div>

                      {/* Textarea Catatan Dosen */}
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <label htmlFor="decision-notes" className="font-semibold text-ink">
                            Catatan Pembimbing
                            {decision !== DECISION_STATUS.VALID && (
                              <span className="text-rose-500 ml-1 font-bold">*</span>
                            )}
                          </label>
                          <span className="text-[10px] text-muted font-mono">
                            {catatan.length}/10.000
                          </span>
                        </div>
                        <textarea
                          id="decision-notes"
                          rows={3}
                          value={catatan}
                          onChange={(e) => setCatatan(e.target.value.slice(0, 10000))}
                          disabled={submitting}
                          placeholder={
                            decision === DECISION_STATUS.VALID
                              ? 'Tuliskan catatan arahan lanjutan (opsional)...'
                              : decision === DECISION_STATUS.REVISI
                              ? 'Tuliskan poin-poin yang wajib diperbaiki oleh mahasiswa (wajib)...'
                              : 'Tuliskan alasan penolakan sesi bimbingan (wajib)...'
                          }
                          className="w-full rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand leading-relaxed"
                        />
                        {decision !== DECISION_STATUS.VALID && !catatan.trim() && (
                          <p className="text-[11px] text-amber-700 mt-1 flex items-center gap-1">
                            <IconExclamationTriangle className="size-3 shrink-0" />
                            Catatan wajib diisi ketika meminta perbaikan atau menolak sesi.
                          </p>
                        )}
                      </div>

                      {/* Action Button Footer */}
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={onClose}
                          disabled={submitting}
                          className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          disabled={
                            submitting || !isReviewCurrent || !detail?.boleh_validasi ||
                            (decision !== DECISION_STATUS.VALID && !catatan.trim())
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            decision === DECISION_STATUS.VALID
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : decision === DECISION_STATUS.REVISI
                              ? 'bg-amber-600 hover:bg-amber-700'
                              : 'bg-rose-600 hover:bg-rose-700'
                          }`}
                        >
                          {submitting ? (
                            <>
                              <IconSpinner className="size-3.5 animate-spin" />
                              <span>Menyimpan…</span>
                            </>
                          ) : (
                            <>
                              {decision === DECISION_STATUS.VALID && <IconCheckCircle className="size-3.5" />}
                              {decision === DECISION_STATUS.REVISI && <IconExclamationTriangle className="size-3.5" />}
                              {decision === DECISION_STATUS.DITOLAK && <IconClose className="size-3.5" />}
                              <span>
                                {decision === DECISION_STATUS.VALID
                                  ? 'Validasi Sesi Ini'
                                  : decision === DECISION_STATUS.REVISI
                                  ? 'Kirim Arahan Revisi'
                                  : 'Tolak Sesi Bimbingan'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* Display Catatan yang Sudah Ditetapkan */
                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-bold text-ink">Catatan Telaah Tersimpan:</span>
                        {detail?.diperiksa_at && (
                          <span className="text-[11px] text-muted flex items-center gap-1">
                            <IconClock className="size-3" />
                            {formatDateTime(detail.diperiksa_at)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-secondary leading-relaxed whitespace-pre-wrap">
                        {detail?.catatan_pembimbing_terakhir || (
                          <span className="italic text-muted">Tidak ada catatan khusus yang diberikan pada sesi ini.</span>
                        )}
                      </p>
                    </div>
                  )}
                </div>

                {/* 2. SEKSI LINIMASA RIWAYAT AUDIT TRAIL */}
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
                          nodeRing: 'ring-slate-100',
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
              </section>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
