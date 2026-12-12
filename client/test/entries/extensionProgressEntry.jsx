import { ApplicationProgressView } from '../../src/components/mahasiswa/pengajuan-bersama/progress/index.js';
import { buildExtensionProgress } from '../../src/components/mahasiswa/perpanjangan/extensionProgressModel.jsx';

export default function ExtensionProgressFixture({ detail, reviews = null, stage = 'ISCP' }) {
  return <ApplicationProgressView {...buildExtensionProgress(detail, reviews, { stage, onRevisionClick: () => {} }).view} />;
}
