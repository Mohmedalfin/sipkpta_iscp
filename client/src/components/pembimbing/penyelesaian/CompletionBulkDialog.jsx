import { Dialog } from '../../common/WorkspaceUi.jsx';
import useSupervisorCompletionApproval from '../../../hooks/useSupervisorCompletionApproval.js';
import CompletionApprovalForm from './CompletionApprovalForm.jsx';

export default function CompletionBulkDialog({ stage, ids, blocked, changed, onClose, onSuccess }) {
  const action = useSupervisorCompletionApproval(stage);
  return <Dialog title="ACC penyelesaian terpilih" busy={action.busy} onClose={onClose}>
    <p className="text-sm text-secondary">{ids.length} pengajuan terpilih. Semua pengajuan harus memenuhi syarat.</p>
    {changed && <p role="alert" className="text-sm text-amber-800">
      Kesiapan pengajuan berubah. Tutup dialog untuk memeriksa kembali pilihan Anda.
    </p>}
    <CompletionApprovalForm label="Konfirmasi ACC" disabled={action.busy || blocked || changed}
      onConfirm={(note) => action.confirm({ applicationIds: ids, note, bulk: true }, onSuccess)} />
  </Dialog>;
}
