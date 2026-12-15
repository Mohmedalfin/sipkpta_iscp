import { ApplicationProgressView } from './progress/index.js';
import { buildStageProgress } from './stageProgressModel.jsx';
import ProposalRevisionPanel from './ProposalRevisionPanel.jsx';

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
 * @param {Function} [props.reviseProposal]
 * @param {Function} [props.onProposalRevised]
 * @param {Function} [props.resolveError]
 * @param {Function} [props.getHistory]
 */
export default function ApplicationTracker({
  stage = 'ISCP', prerequisiteStage = 'KP', guidanceEnabled = true, detail, reviews = null, reviewError = '',
  onOpenProposalRevision, getHistory, reviseProposal, onProposalRevised, resolveError, rejection,
}) {
  if (!detail) return null;
  const { view, revisionProposalId } = buildStageProgress(detail, reviews, {
    stage, prerequisiteStage, guidanceEnabled, reviewError,
    onRevisionClick: onOpenProposalRevision,
  });
  const history = getHistory ? {
    stage, pengajuanId: detail.id, getHistory, errorMessage: resolveError,
    examiner: detail.jenis_pengajuan === 'PERPANJANGAN' ? 'Kaprodi' : 'Admin Prodi',
  } : undefined;
  return (
    <ApplicationProgressView key={detail.id} {...view} history={history} afterHeader={rejection ?? view.afterHeader}>
      {revisionProposalId && (
        <ProposalRevisionPanel key={revisionProposalId} stage={stage} detail={detail} reviews={reviews}
          proposalId={revisionProposalId} reviseProposal={reviseProposal} onSuccess={onProposalRevised}
          resolveError={resolveError} />
      )}
    </ApplicationProgressView>
  );
}
