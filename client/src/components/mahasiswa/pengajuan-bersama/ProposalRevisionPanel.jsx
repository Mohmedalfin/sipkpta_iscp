import { CorrectionHeading } from '../../common/CorrectionUi.jsx';
import { IconDocumentText } from '../../common/Icons.jsx';
import ProposalRevisionForm from './ProposalRevisionForm.jsx';

export default function ProposalRevisionPanel(props) {
  return <ProposalRevisionForm {...props}
    className="mb-20 overflow-hidden rounded-xl border border-line bg-white shadow-2xs"
    header={<CorrectionHeading icon={IconDocumentText} title="Revisi proposal"
      description="Ikuti arahan Reviewer dan kirim proposal versi terbaru." />} />;
}
