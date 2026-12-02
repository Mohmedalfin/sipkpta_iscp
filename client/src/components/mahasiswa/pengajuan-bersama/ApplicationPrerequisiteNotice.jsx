import { Link } from 'react-router-dom';
import AnchoredPopover from '../../common/AnchoredPopover.jsx';

const actionClass = 'inline-flex rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

export default function ApplicationPrerequisiteNotice({ missingDocuments, prerequisiteStage }) {
  const label = missingDocuments && !prerequisiteStage ? 'Berkas belum lengkap' : 'Prasyarat belum terpenuhi';
  return (
    <AnchoredPopover label={label}>
      <div className="space-y-2 pr-6 text-xs leading-relaxed text-ink">
        {prerequisiteStage && <p>Prasyarat {prerequisiteStage} belum terpenuhi. Selesaikan tahap tersebut sebelum mengirim pengajuan.</p>}
        {missingDocuments && <p>
          Berkas data diri belum lengkap. Silakan lengkapi sebelum mengirim pengajuan.
        </p>}
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {prerequisiteStage && <Link to={`/mahasiswa/pengajuan/${prerequisiteStage.toLowerCase()}`} className={actionClass}>
          Lihat status {prerequisiteStage}
        </Link>}
        {missingDocuments && <Link to="/mahasiswa/dokumen" className={actionClass}>
          Lengkapi dokumen
        </Link>}
      </div>
    </AnchoredPopover>
  );
}
