import { useQuery } from '@tanstack/react-query';
import { QueryState } from '../../common/QueryState.jsx';
import { Dialog, formatStatusLabel, panelClass } from '../../common/WorkspaceUi.jsx';
import useSupervisorCompletionApproval from '../../../hooks/useSupervisorCompletionApproval.js';
import { fetchSupervisorCompletionDetail } from '../../../services/penyelesaianPembimbing.js';
import { SUPERVISOR_COMPLETION_QUERY } from '../../../services/realtimeQueries.js';
import CompletionApprovalForm from './CompletionApprovalForm.jsx';

export default function CompletionDetail({ stage, id, onClose }) {
  const query = useQuery({
    queryKey: [SUPERVISOR_COMPLETION_QUERY.detail, stage, id],
    queryFn: ({ signal }) => fetchSupervisorCompletionDetail(stage, id, signal),
  });
  const action = useSupervisorCompletionApproval(stage);

  return <Dialog title={'Penyelesaian ' + stage} onClose={onClose} busy={action.busy}>
    <QueryState query={query}>{(detail) => <>
      <div className={panelClass + ' space-y-1 text-sm text-secondary'}>
        <h3 className="font-bold text-ink">{detail.mahasiswa.nama_lengkap} / {detail.mahasiswa.nim}</h3>
        <p>{detail.periode.tahun_ajaran} {detail.periode.semester} / {formatStatusLabel(detail.status)}</p>
        <p>{detail.requirements.bimbingan.tervalidasi} sesi tervalidasi. Target {detail.requirements.bimbingan.minimal ?? 'belum tersedia'}.</p>
        {detail.reasons.map((reason) => <p key={reason.code}>{reason.message}</p>)}
        {detail.penyelesaian && <p>Bukti ACC #{detail.penyelesaian.id}. {detail.penyelesaian.catatan_penyelesaian}</p>}
      </div>
      {detail.is_eligible && <CompletionApprovalForm label="ACC Penyelesaian" disabled={action.busy || query.isFetching}
        onConfirm={(note) => action.confirm({ applicationIds: [id], note, bulk: false })} />}
    </>}</QueryState>
  </Dialog>;
}
