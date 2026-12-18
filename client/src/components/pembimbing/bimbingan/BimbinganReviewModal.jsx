import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import useSupervisorGuidanceReview from '../../../hooks/useSupervisorGuidanceReview.js';
import { BIMBINGAN_STATUS } from '../../../services/bimbinganPembimbing.js';
import { latestBimbinganAttachments } from '../../../utils/bimbinganHistory.js';
import ModalHeader from '../../common/ModalHeader.jsx';
import { IconExclamationCircle, IconRefresh, IconSpinner } from '../../common/Icons.jsx';
import BimbinganStatusBadge from '../../common/BimbinganStatusBadge.jsx';
import { formatShortDate } from '../../../utils/bimbinganFormat.js';
import GuidanceReviewDecision from './GuidanceReviewDecision.jsx';
import BimbinganHistory from '../../common/BimbinganHistory.jsx';
import GuidanceReviewMaterial from './GuidanceReviewMaterial.jsx';

function getInitials(name) {
  if (!name?.trim()) return 'M';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function BimbinganReviewModal({ isOpen, onClose, sessionItem, onDecisionSuccess }) {
  const stage = useAcademicStage();
  const modalRef = useRef(null);
  const [mobileTab, setMobileTab] = useState('materi');
  const review = useSupervisorGuidanceReview({
    stage, sessionItem, isOpen, onClose, onDecisionSuccess, onReviewLatest: () => setMobileTab('materi'),
  });
  const { detail, loading, error } = review;
  const mahasiswa = sessionItem?.pengajuan?.mahasiswa || detail?.pengajuan?.mahasiswa || {};
  const versiTopik = sessionItem?.pengajuan?.versi_topik || detail?.pengajuan?.versi_topik;
  const attachments = latestBimbinganAttachments(detail);

  useFocusTrap(modalRef, isOpen, review.dismiss);

  if (!isOpen) return null;

  const currentStatus = detail?.status_bimbingan || sessionItem?.status_bimbingan;
  const isPendingReview = currentStatus === BIMBINGAN_STATUS.MENUNGGU;
  const sessionJenis = detail?.jenis_bimbingan || sessionItem?.jenis_bimbingan;
  const jenisLabel = sessionJenis === 'ONLINE' ? 'Daring (online)' : 'Tatap muka (offline)';
  const sessionDate = sessionJenis === 'ONLINE'
    ? detail?.diajukan_pertama_at ?? detail?.tanggal_bimbingan ?? sessionItem?.tanggal_bimbingan
    : detail?.tanggal_bimbingan ?? sessionItem?.tanggal_bimbingan;
  const subtitle = [
    `Kirim ke-${detail?.versi_pengiriman_terakhir || sessionItem?.versi_pengiriman_terakhir || 1}`,
    jenisLabel,
    sessionDate && formatShortDate(sessionDate),
  ].filter(Boolean).join(' • ');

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
                <span className="text-xs text-blue-100/90 tabular-nums font-normal">
                  {mahasiswa.nim}
                </span>
              )}
            </span>
          }
          subtitle={subtitle}
          badge={<BimbinganStatusBadge status={currentStatus} />}
          onClose={review.dismiss}
          disabled={review.submitting}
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
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-canvas">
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
                onClick={review.retry}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer"
              >
                <IconRefresh className="size-3.5" />
                <span>Coba Lagi</span>
              </button>
            </div>
          ) : (
            <>
              <GuidanceReviewMaterial bimbinganId={sessionItem?.id} attachments={attachments} stage={stage}
                topicTitle={versiTopik?.judul_penelitian} summary={detail?.ringkasan}
                hidden={mobileTab === 'keputusan'} />
              <section
                className={`flex-1 min-h-0 h-full flex flex-col bg-white overflow-y-auto border-t lg:border-t-0 lg:border-l border-line ${
                  mobileTab === 'materi' ? 'hidden lg:flex' : 'flex'
                }`}
              >
                <GuidanceReviewDecision detail={detail} isPendingReview={isPendingReview}
                  onClose={review.dismiss} review={review} />
                <div className="flex-1 p-4">
                  <BimbinganHistory items={detail?.riwayat ?? []} title="Riwayat sesi" bare />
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
