import { ApplicationProgressView } from '../pengajuan-bersama/progress/index.js';
import ApplicationDocumentUploader from '../pengajuan-bersama/ApplicationDocumentUploader.jsx';
import useStageReviews from '../../../hooks/useStageReviews.js';
import { EXTENSION_REVIEWS_FAMILY } from '../../../hooks/useExtensionStage.js';
import useExtensionDownload from '../../../hooks/useExtensionDownload.js';
import { extensionApi, extensionErrorMessage } from '../../../services/perpanjangan.js';
import { withDocumentCodes } from '../../../utils/perpanjangan.js';
import { buildExtensionProgress } from './extensionProgressModel.jsx';
import ExtensionSubmitPanel from './ExtensionSubmitPanel.jsx';

/** Pengajuan perpanjangan yang sudah dikirim: progres bersama, catatan reviewer, dan berkas (hanya baca). */
export default function ExtensionSubmittedView({ stage, detail }) {
  const { reviews, reviewError } = useStageReviews(stage, detail, extensionApi.getReviews, EXTENSION_REVIEWS_FAMILY);
  const handleDownload = useExtensionDownload(detail.id);
  const view = buildExtensionProgress(detail, reviews, { stage, reviewError });

  return (
    <div className="space-y-6">
      <ApplicationProgressView {...view} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ApplicationDocumentUploader stage={`Perpanjangan ${stage}`} errorMessage={extensionErrorMessage}
            downloadDocument={extensionApi.downloadDocument} pengajuanId={detail.id} requirements={detail.requirements ?? []}
            dokumenList={withDocumentCodes(detail)} onUpload={async () => {}} onDownload={handleDownload} editable={false} />
        </div>
        <div className="lg:col-span-4">
          <ExtensionSubmitPanel detail={detail} />
        </div>
      </div>
    </div>
  );
}
