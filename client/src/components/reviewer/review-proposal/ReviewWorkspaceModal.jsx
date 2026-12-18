import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { lazy, Suspense, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import useReviewWorkspace from '../../../hooks/useReviewWorkspace.js';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconArrowDownTray,
  IconArrowLeft,
  IconArrowRight,
  IconExclamationCircle,
  IconSpinner,
} from '../../common/Icons.jsx';
import { saveReviewerBlob } from '../../../services/reviewerProposal.js';
import ReviewDecisionForm from './ReviewDecisionForm.jsx';
import ReviewHistory from './ReviewHistory.jsx';
import ReviewTeamProgress from './ReviewTeamProgress.jsx';

const PdfPreview = lazy(() => import('../../common/PdfPreview.jsx'));
// Salinan pdfToolbarClass agar pdf.js tetap dimuat malas (lazy) lewat PdfPreview.
const pdfToolbarClass = 'flex min-h-12 items-center gap-2 border-b border-line bg-white px-3 py-2';

/**
 * Format ukuran file ke satuan yang terbaca
 */
function formatFileSize(bytes) {
  if (!bytes || Number.isNaN(bytes)) return '';
  const num = Number(bytes);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Ekstraksi inisial nama
 */
function getInitials(name) {
  if (!name) return 'M';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Modal pemeriksaan proposal oleh Reviewer.
 * Mengikuti pola load dan layout stabil dari verifikasi-data-diri (tinggi konsisten sebelum dan sesudah data terload).
 *
 * @param {object} props
 * @param {number} props.id - ID pengajuan
 * @param {object} [props.initialItem] - Data ringkasan awal mahasiswa untuk mencegah layout shift
 * @param {Function} props.onClose - Handler saat modal ditutup
 * @param {Function} props.onSaved - Callback setelah keputusan berhasil disimpan
 * @param {number} [props.queueIndex=1] - Nomor urut mahasiswa aktif pada antrean
 * @param {number} [props.queueTotal=1] - Total mahasiswa pada antrean
 * @param {Function} [props.onPrevStudent] - Navigasi ke mahasiswa sebelumnya
 * @param {Function} [props.onNextStudent] - Navigasi ke mahasiswa berikutnya
 */
export default function ReviewWorkspaceModal({
  id,
  initialItem = null,
  onClose,
  onSaved,
  queueIndex = 1,
  queueTotal = 1,
  onPrevStudent,
  onNextStudent,
}) {
  const stage = useAcademicStage();
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [mobileTab, setMobileTab] = useState('preview'); // 'preview' | 'review'
  const [versionNotice, setVersionNotice] = useState('');
  const queuedProposalId = initialItem?.versi_proposal?.id;

  const { state, reloadDetail, retryPdf } = useReviewWorkspace({ id, stage, queuedProposalId });

  useFocusTrap(ref, true, () => {
    if (!busy) onClose();
  });

  function saved() {
    setVersionNotice('');
    onSaved();
    void reloadDetail();
  }

  function refreshStaleProposal() {
    setVersionNotice('Proposal telah diperbarui. Periksa versi terbaru sebelum mengirim hasil review.');
    void reloadDetail();
  }

  // Nama mahasiswa & periode akademik (didukung fallback data antrean tabel agar header instan tanpa layout shift)
  const mahasiswaNama =
    state.detail?.mahasiswa?.nama_lengkap ||
    initialItem?.mahasiswa?.nama_lengkap ||
    'Memuat data mahasiswa…';
  const mahasiswaNim =
    state.detail?.mahasiswa?.nim ||
    initialItem?.mahasiswa?.nim ||
    '-';
  const periode = state.detail?.periode
    ? `${state.detail.periode.tahun_ajaran} (${state.detail.periode.semester})`
    : initialItem?.periode
    ? `${initialItem.periode.tahun_ajaran} (${initialItem.periode.semester})`
    : '';

  const documentTitle = (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-semibold text-ink">{state.detail?.judul || `Proposal ${stage}`}</p>
      <p className="truncate text-xs text-muted">
        Versi v{state.detail?.versi_proposal?.nomor_versi || 1}
        {state.detail?.proposal?.ukuran_bytes ? ` • ${formatFileSize(state.detail.proposal.ukuran_bytes)}` : ''}
      </p>
    </div>
  );
  const downloadButton = state.blob ? (
    <button
      type="button"
      onClick={() => saveReviewerBlob(state.blob, state.detail?.proposal?.nama_file_asli || `Proposal_${stage}.pdf`)}
      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-secondary hover:text-ink"
      title="Unduh berkas PDF proposal"
    >
      <IconArrowDownTray className="size-3.5" />
      <span>Unduh PDF</span>
    </button>
  ) : null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-workspace-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6 bg-slate-950/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        ref={ref}
        className="relative w-full max-w-7xl 2xl:max-w-screen-2xl h-[94vh] sm:h-[92vh] max-h-[920px] 2xl:max-h-[980px] rounded-[20px] sm:rounded-[24px] bg-white flex flex-col overflow-hidden shadow-2xl text-ink"
      >
        {/* ================= 1. MODAL TOP HEADER ================= */}
        <ModalHeader
          titleId="review-workspace-title"
          title={
            <span className="inline-flex items-center gap-2.5">
              <span className="relative shrink-0 inline-flex">
                <span className="size-7 sm:size-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center text-white font-bold text-[11px] sm:text-xs tracking-tight">
                  {getInitials(mahasiswaNama)}
                </span>
                <span
                  className="absolute bottom-0 right-0 size-2 sm:size-2.5 rounded-full bg-emerald-400 ring-2 ring-brand"
                  title="Status Mahasiswa Aktif"
                  aria-hidden="true"
                />
              </span>
              <span className="truncate">{mahasiswaNama}</span>
            </span>
          }
          subtitle={[`NIM ${mahasiswaNim}`, stage, periode && `Periode ${periode}`, state.detail?.versi_proposal && `Versi proposal v${state.detail.versi_proposal.nomor_versi}`].filter(Boolean).join(' • ')}
          actions={
            queueTotal > 1 ? (
              <div className="inline-flex items-center rounded-full border border-white/20 bg-white/10 p-0.5 backdrop-blur-xs">
                <button
                  type="button"
                  disabled={queueIndex <= 1 || state.loading || busy}
                  onClick={onPrevStudent}
                  className="size-6 sm:size-7 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                  title="Proposal sebelumnya"
                  aria-label="Proposal sebelumnya"
                >
                  <IconArrowLeft className="size-3 sm:size-3.5" />
                </button>
                <span className="px-2 sm:px-2.5 text-[10px] sm:text-[11px] font-mono font-semibold text-white select-none">
                  {queueIndex} / {queueTotal}
                </span>
                <button
                  type="button"
                  disabled={queueIndex >= queueTotal || state.loading || busy}
                  onClick={onNextStudent}
                  className="size-6 sm:size-7 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                  title="Proposal berikutnya"
                  aria-label="Proposal berikutnya"
                >
                  <IconArrowRight className="size-3 sm:size-3.5" />
                </button>
              </div>
            ) : null
          }
          onClose={onClose}
          disabled={busy}
        />

        {/* ================= 2. MOBILE VIEW TAB SWITCHER ================= */}
        <div className="flex lg:hidden bg-white border-b border-slate-900/[0.08] px-4 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`flex-1 py-2.5 font-bold text-center border-b-2 transition-colors cursor-pointer ${
              mobileTab === 'preview'
                ? 'border-brand text-brand'
                : 'border-transparent text-secondary hover:text-ink'
            }`}
          >
            Pratinjau PDF Proposal
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('review')}
            className={`flex-1 py-2.5 font-bold text-center border-b-2 transition-colors cursor-pointer ${
              mobileTab === 'review'
                ? 'border-brand text-brand'
                : 'border-transparent text-secondary hover:text-ink'
            }`}
          >
            Keputusan & Histori
          </button>
        </div>

        {/* ================= 3. MAIN WORKSPACE CONTENT ================= */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-canvas">
          {/* Loading State: Mengisi penuh tinggi workspace tanpa mengecilkan layout */}
          {state.loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 bg-slate-50/50">
              <IconSpinner className="size-8 text-brand animate-spin" />
              <p className="text-xs text-secondary font-medium">
                Memuat berkas proposal & riwayat telaah…
              </p>
              <p className="text-[11px] text-muted">Memvalidasi penugasan aktif Anda</p>
            </div>
          ) : state.error ? (
            /* Error State */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/50">
              <IconExclamationCircle className="size-10 text-danger mb-2" />
              <p className="text-sm font-bold text-ink">Gagal Memuat Data Proposal</p>
              <p className="text-xs text-secondary mt-1 max-w-md">{state.error}</p>
              <button
                type="button"
                onClick={reloadDetail}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer"
              >
                <span>Coba Lagi</span>
              </button>
            </div>
          ) : (
            /* 2-Pane Workspace Layout */
            <>
              {/* ------------ LEFT PANE: PENAMPIL DOKUMEN PDF ------------ */}
              <section
                className={`min-h-0 h-full w-full min-w-0 flex-1 flex-col p-3 sm:p-4 ${mobileTab === 'review' ? 'hidden lg:flex' : 'flex'}`}
              >
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-white">
                  {state.pdfLoading ? (
                    <>
                      <div className={pdfToolbarClass}>{documentTitle}</div>
                      <div role="status" className="flex flex-1 items-center justify-center gap-2 text-xs text-muted">
                        <IconSpinner className="size-5 motion-safe:animate-spin text-brand" />
                        Memuat proposal PDF…
                      </div>
                    </>
                  ) : state.pdfError ? (
                    <>
                      <div className={pdfToolbarClass}>{documentTitle}</div>
                      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                        <IconExclamationCircle className="mb-2 size-8 text-rose-500" />
                        <p className="text-xs font-bold text-ink">Pratinjau PDF tidak dapat dimuat</p>
                        <p className="mt-1 max-w-sm text-[11px] text-muted">{state.pdfError}</p>
                        <button type="button" onClick={retryPdf} className="mt-3 cursor-pointer text-xs font-semibold text-brand hover:underline">
                          Coba muat ulang berkas
                        </button>
                      </div>
                    </>
                  ) : (
                    <Suspense
                      fallback={
                        <>
                          <div className={pdfToolbarClass}>{documentTitle}</div>
                          <div className="flex flex-1 flex-col items-center justify-center text-xs text-muted">
                            <IconSpinner className="mb-2 size-6 animate-spin text-brand" />
                            <span>Menyiapkan pratinjau dokumen PDF…</span>
                          </div>
                        </>
                      }
                    >
                      <PdfPreview url={state.url} title={`Proposal ${stage}`} toolbarStart={documentTitle} toolbarEnd={downloadButton} />
                    </Suspense>
                  )}
                </div>
              </section>

              {/* ------------ RIGHT PANE: TIM, KEPUTUSAN, RIWAYAT ------------ */}
              <aside
                className={`min-h-0 h-full w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-line bg-white p-4 [scrollbar-gutter:stable]
                  lg:w-[400px] lg:border-t-0 lg:border-l xl:w-[440px] ${mobileTab === 'preview' ? 'hidden lg:flex' : 'flex'}`}
              >
                <ReviewTeamProgress
                  layak={state.detail?.rekap?.jumlah_layak_versi_terkini ?? 0}
                  total={state.detail?.rekap?.jumlah_reviewer_aktif ?? 1}
                />

                {state.detail?.proposal?.catatan_perbaikan && (
                  <div className="shrink-0 rounded-xl border border-amber-300 bg-amber-50/50 px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-amber-800">Catatan perbaikan dari mahasiswa</p>
                    <p className="mt-0.5 text-xs leading-relaxed whitespace-pre-wrap break-words text-secondary">
                      {state.detail.proposal.catatan_perbaikan}
                    </p>
                  </div>
                )}

                {versionNotice && <p role="status" className="shrink-0 rounded-xl border border-line bg-white p-3 text-xs text-secondary">{versionNotice}</p>}
                <ReviewDecisionForm
                  key={state.detail.versi_proposal?.id}
                  detail={state.detail}
                  onSaved={saved}
                  onBusy={setBusy}
                  onStale={refreshStaleProposal}
                />

                <ReviewHistory items={state.detail?.riwayat_saya || []} />
              </aside>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
