import { Link } from 'react-router-dom';
import AnchoredPopover from '../../common/AnchoredPopover.jsx';

const actionClass = 'inline-flex rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

export default function ApplicationPrerequisiteNotice({ fulfilled, prerequisiteStage }) {
  if (typeof fulfilled !== 'boolean') return null;

  const label = fulfilled ? 'Prasyarat terpenuhi' : prerequisiteStage ? 'Prasyarat belum terpenuhi' : 'Berkas belum lengkap';
  const to = prerequisiteStage ? '/mahasiswa/pengajuan/' + prerequisiteStage.toLowerCase() : '/mahasiswa/dokumen';
  const action = prerequisiteStage ? 'Lihat status ' + prerequisiteStage : 'Lengkapi dokumen';
  const message = prerequisiteStage
    ? fulfilled
      ? 'Tahap ' + prerequisiteStage + ' sudah diselesaikan.'
      : 'Prasyarat ' + prerequisiteStage + ' belum terpenuhi. Selesaikan tahap tersebut sebelum mengirim pengajuan.'
    : fulfilled
      ? 'Berkas data diri sudah lengkap.'
      : 'Berkas data diri belum lengkap. Silakan lengkapi sebelum mengirim pengajuan.';

  return (
    <div className="ml-auto">
      <AnchoredPopover label={label} tone={fulfilled ? 'info' : 'warning'}>
        <p className="pr-6 text-xs leading-relaxed text-ink">{message}</p>
        {!fulfilled && (
          <div className="mt-3 flex justify-end">
            <Link to={to} className={actionClass}>{action}</Link>
          </div>
        )}
      </AnchoredPopover>
    </div>
  );
}
