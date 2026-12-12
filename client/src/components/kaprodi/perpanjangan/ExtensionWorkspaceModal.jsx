import { getAssignmentInitials } from '../assignmentDisplay.js';
import ModalHeader from '../../common/ModalHeader.jsx';
import { SplitModalSkeleton } from '../../common/ModalSkeleton.jsx';
import { IconArrowLeft, IconArrowRight, IconExclamationCircle } from '../../common/Icons.jsx';
import useDetailQuery from '../../../hooks/useDetailQuery.js';
import useKaprodiExtensionActions from '../../../hooks/useKaprodiExtensionActions.js';
import { kaprodiExtensionDetailQuery, kaprodiExtensionErrorMessage } from '../../../services/kaprodiPerpanjangan.js';
import { isAwaitingDecision } from '../../../utils/kaprodiPerpanjangan.js';
import ExtensionTopicCard from './ExtensionTopicCard.jsx';
import ExtensionDocumentReview from './ExtensionDocumentReview.jsx';
import ExtensionReviewerPanel from './ExtensionReviewerPanel.jsx';
import ExtensionDecisionPanel from './ExtensionDecisionPanel.jsx';
import ExtensionStatusHistory from './ExtensionStatusHistory.jsx';

function QueueNav({ index, total, disabled, onPrev, onNext }) {
  if (total <= 1) return null;
  const button = 'size-6 sm:size-7 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer';
  return (
    <div className="inline-flex items-center rounded-full border border-white/20 bg-white/10 p-0.5 backdrop-blur-xs">
      <button type="button" disabled={index <= 1 || disabled} onClick={onPrev} className={button}
        title="Pengajuan Sebelumnya" aria-label="Pengajuan Sebelumnya"><IconArrowLeft className="size-3 sm:size-3.5" /></button>
      <span className="px-2 sm:px-2.5 text-[10px] sm:text-[11px] font-mono font-semibold text-white select-none">{index} / {total}</span>
      <button type="button" disabled={index >= total || disabled} onClick={onNext} className={button}
        title="Pengajuan Berikutnya" aria-label="Pengajuan Berikutnya"><IconArrowRight className="size-3 sm:size-3.5" /></button>
    </div>
  );
}

function Body({ detail, stage, actions }) {
  const awaiting = isAwaitingDecision(detail);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 space-y-4">
        <ExtensionTopicCard detail={detail} />
        <ExtensionDocumentReview detail={detail} locked={!awaiting} busy={actions.busy}
          onExamine={actions.examine} onDownload={actions.download} />
        {detail.reviewRequired && (
          <ExtensionReviewerPanel detail={detail} stage={stage} locked={!awaiting} busy={actions.busy}
            onAssign={actions.assignReviewers} />
        )}
      </div>
      <div className="lg:col-span-6 space-y-4">
        <ExtensionDecisionPanel detail={detail} busy={actions.busy} onDecide={actions.decide} />
        <ExtensionStatusHistory history={detail.riwayat_status} />
      </div>
    </div>
  );
}

/** Modal kerja Kaprodi untuk satu perpanjangan: periksa berkas, tetapkan reviewer, lalu putuskan. */
export default function ExtensionWorkspaceModal({
  open = false, onClose, applicationId, preview, queueIndex = 1, queueTotal = 1, onPrev, onNext, stage = 'KP',
}) {
  const { data: detail, loading, error } = useDetailQuery(kaprodiExtensionDetailQuery(applicationId), {
    enabled: open && applicationId != null,
    errorMessage: (reason) => kaprodiExtensionErrorMessage(reason, 'Gagal memuat detail perpanjangan.'),
  });
  const actions = useKaprodiExtensionActions(applicationId);
  if (!open) return null;

  const student = detail?.mahasiswa ?? preview;
  const name = student?.nama_lengkap || 'Memuat...';
  const period = detail?.periode_akademik ? `${detail.periode_akademik.tahun_ajaran} (${detail.periode_akademik.semester})` : '';

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="modal-extension-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-[22px] bg-white shadow-2xl overflow-hidden">
        <ModalHeader titleId="modal-extension-title"
          title={<span className="inline-flex items-center gap-2.5">
            <span className="size-7 sm:size-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center font-bold text-[11px] sm:text-xs text-white select-none">
              {getAssignmentInitials(name)}
            </span>
            <span className="truncate">{name}</span>
          </span>}
          subtitle={<span>NIM: <span className="font-mono font-semibold text-white">{student?.nim || '-'}</span>
            {period ? ` • Perpanjangan ${stage} • ${period}` : ''}</span>}
          actions={<QueueNav index={queueIndex} total={queueTotal} disabled={loading || actions.busy} onPrev={onPrev} onNext={onNext} />}
          onClose={() => { if (!actions.busy) onClose(); }} disabled={actions.busy} />
        <div className="p-5 overflow-y-auto [scrollbar-gutter:stable] space-y-5 flex-1 bg-slate-50/40">
          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-danger">
              <IconExclamationCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{error}</div>
            </div>
          )}
          {loading ? <SplitModalSkeleton label="Memuat rincian perpanjangan" />
            : detail && <Body key={detail.id} detail={detail} stage={stage} actions={actions} />}
        </div>
      </div>
    </div>
  );
}
