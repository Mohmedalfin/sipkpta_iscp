import { pengajuanKpErrorMessage, uploadKpRevisedProposal } from '../../../services/pengajuanKp.js';
import { ApplicationProgressView } from '../pengajuan-bersama/progress/index.js';
import ProposalRevisionPanel from '../pengajuan-bersama/ProposalRevisionPanel.jsx';
import { buildKpProgress } from './kpProgressModel.jsx';

function reviseProposal(id, { file, expected_dokumen_pengajuan_id, catatan }) {
  return uploadKpRevisedProposal(id, file, expected_dokumen_pengajuan_id, catatan);
}

/**
 * Pelacak progres pengajuan KP mahasiswa setelah pengajuan dikirim.
 * Tampilan disusun oleh `ApplicationProgressView`; komponen ini hanya menyiapkan data KP
 * dan menyambungkan panel revisi proposal.
 *
 * @param {object} props
 * @param {object} props.pengajuan Detail pengajuan.
 * @param {object|null} [props.reviews] Respons `/review` dari server.
 * @param {string} [props.reviewError]
 * @param {Function} props.onRefresh Memuat ulang detail pengajuan setelah revisi dikirim.
 * @param {object|null} [props.jadwal]
 * @param {object|null} [props.dataDiri]
 */
export default function KpApplicationTracker({
  pengajuan, reviews = null, reviewError = '', onRefresh, jadwal = null, dataDiri = null, rejection,
}) {
  if (!pengajuan) return null;

  const { view, revisionProposalId } = buildKpProgress(pengajuan, reviews, { jadwal, dataDiri, reviewError });

  return (
    <ApplicationProgressView key={pengajuan.id} {...view} afterHeader={rejection}>
      {revisionProposalId && (
        <ProposalRevisionPanel key={revisionProposalId} stage="KP" detail={pengajuan} reviews={reviews}
          proposalId={revisionProposalId} reviseProposal={reviseProposal} resolveError={pengajuanKpErrorMessage}
          onSuccess={onRefresh} />
      )}
    </ApplicationProgressView>
  );
}
