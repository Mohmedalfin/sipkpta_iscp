import { Link } from 'react-router-dom';
import { IconAcademicCap, IconArrowRight, IconBriefcase, IconClock, IconMapPin } from '../../common/Icons.jsx';
import {
  buildProgressSteps, checksComplete, isExtensionApplication, isReviewRequired, needsAdminRevision, resolveStatusConfig, resolveStepStatuses, summarizeReviews,
} from '../../../utils/applicationProgress.js';

const STAGE_COPY = Object.freeze({
  ISCP: { topicLabel: 'Judul Capstone Project', detailTitle: 'Rincian Data Usulan ISCP' },
  TA: { topicLabel: 'Judul Tugas Akhir', detailTitle: 'Rincian Data Usulan Tugas Akhir' },
});

// Revisi proposal ISCP/TA hanya dapat diunggah selama pengajuan masih berstatus DIAJUKAN.
const REVISION_STATUSES = ['DIAJUKAN'];

function supervisorFallback({ stage, prerequisiteStage, isContinuation }) {
  const text = isContinuation && stage !== 'TA' ? `Diwariskan dari ${prerequisiteStage}` : 'Menunggu penetapan resmi Kaprodi';
  return <span className="font-normal text-muted">{text}</span>;
}

/**
 * Memetakan detail pengajuan ISCP/TA dan respons `/review` ke props `ApplicationProgressView`.
 * `reviews` berbentuk sama dengan KP; null berarti belum ada data review.
 */
export function buildStageProgress(detail, reviews, {
  stage, prerequisiteStage, guidanceEnabled = true, reviewError = '', onRevisionClick, onHistoryClick,
}) {
  const copy = STAGE_COPY[stage];
  const status = detail.status_pengajuan;
  const finalization = detail.finalisasi || {};
  const extension = isExtensionApplication(detail);
  const adminRevision = needsAdminRevision(detail);
  const topic = detail.versi_topik || {};
  const supervisor = finalization.pembimbing || null;
  const isContinuation = detail.pilihan_topik === 'LANJUT';
  const review = summarizeReviews(reviews, topic.id);
  const canReviseProposal = review.needsProposalRevision && review.currentProposalId && REVISION_STATUSES.includes(status);
  const guidanceOpen = Boolean(finalization.bimbingan_terbuka || detail.status_pengerjaan === 'SELESAI');

  const statuses = resolveStepStatuses({
    status,
    extension,
    adminRevision,
    checksComplete: checksComplete(detail),
    review,
    supervisorAssigned: Boolean(supervisor),
    reviewRequired: isReviewRequired(detail),
  });
  const statusConfig = resolveStatusConfig(status, adminRevision, extension, statuses);

  const actions = (onHistoryClick || (guidanceOpen && guidanceEnabled)) && (
    <>
      {onHistoryClick && (
        <button
          type="button"
          onClick={onHistoryClick}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-secondary transition-colors hover:bg-subtle cursor-pointer"
        >
          <IconClock className="size-3.5" />
          <span>Riwayat Status</span>
        </button>
      )}
      {guidanceOpen && guidanceEnabled && (
        <Link
          to={`/mahasiswa/bimbingan/iscp?pengajuan_id=${detail.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-brand/90"
        >
          <span>Buka Bimbingan ISCP</span>
          <IconArrowRight className="size-3.5" />
        </Link>
      )}
    </>
  );

  return {
    revisionProposalId: !extension && canReviseProposal ? review.currentProposalId : null,
    view: {
      header: {
        ariaLabel: `Status Pengajuan ${stage}`,
        eyebrow: supervisor ? 'Dosen Pembimbing Resmi' : 'Status Pengajuan',
        statusConfig,
        tag: extension ? 'Perpanjangan' : undefined,
        route: detail.pilihan_topik,
        heading: status === 'TIDAK_ACC' ? statusConfig.label : supervisor?.nama_lengkap || statusConfig.label,
        number: detail.nomor_pengajuan || detail.id,
        submittedAt: detail.diajukan_at,
        topic: { label: copy.topicLabel, title: topic.judul_penelitian || 'Judul Belum Diisi', object: topic.objek_penelitian },
        onRevisionClick: extension && canReviseProposal ? onRevisionClick : undefined,
        actions: actions || undefined,
      },
      steps: buildProgressSteps(statuses, stage, extension),
      reviewError: extension ? undefined : reviewError,
      reviewer: extension ? {
        error: reviewError, activeReviews: review.activeReviews, notes: review.notes, currentReview: review.currentReview,
      } : undefined,
      detail: {
        ariaLabel: `Rincian Usulan ${stage}`,
        title: copy.detailTitle,
        items: [
          { key: 'object', icon: IconBriefcase, label: 'Objek Penelitian', value: topic.objek_penelitian || '-' },
          { key: 'location', icon: IconMapPin, label: 'Lokasi Penelitian', value: topic.lokasi_penelitian || '-' },
          {
            key: 'official', icon: IconAcademicCap, label: 'Dosen Pembimbing Resmi', highlighted: Boolean(supervisor),
            value: supervisor?.nama_lengkap || supervisorFallback({ stage, prerequisiteStage, isContinuation }),
          },
        ],
      },
      afterHeader: detail.catatan_keputusan && (extension || status !== 'TIDAK_ACC') ? (
        <div className="rounded-lg border border-line bg-subtle/60 p-3 text-xs text-secondary">
          <strong className="text-ink">Catatan Admin Prodi:</strong> {detail.catatan_keputusan}
        </div>
      ) : null,
    },
  };
}
