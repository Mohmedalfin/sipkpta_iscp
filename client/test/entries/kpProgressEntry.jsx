import { ApplicationProgressView } from '../../src/components/mahasiswa/pengajuan-bersama/progress/index.js';
import { buildKpProgress } from '../../src/components/mahasiswa/pengajuan-kp/kpProgressModel.jsx';

/** Merender tampilan progres KP lewat komponen bersama, dengan argumen yang sama seperti tracker KP. */
export default function KpProgressFixture({ pengajuan, reviews = null, reviewError = '', jadwal = null, dataDiri = null }) {
  const { view } = buildKpProgress(pengajuan, reviews, {
    jadwal, dataDiri, reviewError, onRevisionClick: () => {},
  });
  return <ApplicationProgressView {...view} />;
}
