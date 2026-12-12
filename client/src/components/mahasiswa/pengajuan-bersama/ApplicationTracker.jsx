import { ApplicationProgressView } from './progress/index.js';
import { buildStageProgress } from './stageProgressModel.jsx';

/**
 * Pelacak progres pengajuan ISCP/TA mahasiswa setelah pengajuan dikirim.
 * Tampilan sama dengan KP; komponen ini hanya menyiapkan data tahap.
 *
 * @param {object} props
 * @param {'ISCP'|'TA'} [props.stage]
 * @param {string} [props.prerequisiteStage]
 * @param {boolean} [props.guidanceEnabled] Menampilkan tautan Buka Bimbingan bila bimbingan terbuka.
 * @param {object} props.detail Detail pengajuan aktif.
 * @param {object|null} [props.reviews] Respons `/review` dari server.
 * @param {string} [props.reviewError]
 * @param {Function} [props.onOpenProposalRevision]
 * @param {Function} [props.onOpenHistory]
 */
export default function ApplicationTracker({
  stage = 'ISCP', prerequisiteStage = 'KP', guidanceEnabled = true, detail, reviews = null, reviewError = '',
  onOpenProposalRevision, onOpenHistory,
}) {
  if (!detail) return null;
  const { view } = buildStageProgress(detail, reviews, {
    stage, prerequisiteStage, guidanceEnabled, reviewError,
    onRevisionClick: onOpenProposalRevision, onHistoryClick: onOpenHistory,
  });
  return <ApplicationProgressView {...view} />;
}
