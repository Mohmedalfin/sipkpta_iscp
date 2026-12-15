import { useState } from 'react';
import { ApplicationProgressView } from '../pengajuan-bersama/progress/index.js';
import ApplicationDocumentUploader from '../pengajuan-bersama/ApplicationDocumentUploader.jsx';
import ApplicationProposalRevisionModal from '../pengajuan-bersama/ApplicationProposalRevisionModal.jsx';
import useStageReviews from '../../../hooks/useStageReviews.js';
import { EXTENSION_REVIEWS_FAMILY } from '../../../hooks/useExtensionStage.js';
import useExtensionDownload from '../../../hooks/useExtensionDownload.js';
import { extensionApi, extensionErrorMessage } from '../../../services/perpanjangan.js';
import { showsExtensionDocuments, withDocumentCodes } from '../../../utils/perpanjangan.js';
import { buildExtensionProgress } from './extensionProgressModel.jsx';
import ExtensionSubmitPanel from './ExtensionSubmitPanel.jsx';

/** Pengajuan perpanjangan yang sudah dikirim: progres bersama, catatan reviewer, dan berkas (hanya baca). */
export default function ExtensionSubmittedView({ stage, detail, onRefresh }) {
  const [revisionOpen, setRevisionOpen] = useState(false);
  const { reviews, reviewError } = useStageReviews(stage, detail, extensionApi.getReviews, EXTENSION_REVIEWS_FAMILY);
  const handleDownload = useExtensionDownload(detail.id);
  const { view, currentProposalId } = buildExtensionProgress(detail, reviews, {
    stage, reviewError, onRevisionClick: () => setRevisionOpen(true),
  });

  // Judul hanya dikirim bila diubah, agar revisi tanpa perubahan judul tidak membuat versi topik baru.
  const reviseProposal = (id, { expected_dokumen_pengajuan_id, expected_versi_topik_id, catatan, topic, file }) => {
    const title = topic?.judul_penelitian;
    const changed = title && title !== detail.versi_topik?.judul_penelitian;
    return extensionApi.reviseProposal(id, {
      proposalId: expected_dokumen_pengajuan_id, topicVersionId: expected_versi_topik_id, note: catatan,
      research: changed ? { title } : undefined, file,
    });
  };

  const showDocuments = showsExtensionDocuments(detail);

  return (
    <div className="space-y-6">
      <ApplicationProgressView {...view} />
      {revisionOpen && (
        <ApplicationProposalRevisionModal stage={`Perpanjangan ${stage}`} open detail={detail} proposalId={currentProposalId}
          reviews={reviews} reviseProposal={reviseProposal} resolveError={extensionErrorMessage}
          onClose={() => setRevisionOpen(false)} onSuccess={onRefresh} />
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {showDocuments && (
          <div className="lg:col-span-8">
            <ApplicationDocumentUploader stage={`Perpanjangan ${stage}`} errorMessage={extensionErrorMessage}
              downloadDocument={extensionApi.downloadDocument} pengajuanId={detail.id} requirements={detail.requirements ?? []}
              dokumenList={withDocumentCodes(detail)} onUpload={async () => {}} onDownload={handleDownload} editable={false} />
          </div>
        )}
        <div className={showDocuments ? "lg:col-span-4" : "lg:col-span-4 lg:col-start-9"}>
          <ExtensionSubmitPanel detail={detail} />
        </div>
      </div>
    </div>
  );
}
