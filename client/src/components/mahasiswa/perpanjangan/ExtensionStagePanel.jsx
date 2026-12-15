import ErrorBanner from '../../common/ErrorBanner.jsx';
import { extensionErrorMessage } from '../../../services/perpanjangan.js';
import useExtensionStage from '../../../hooks/useExtensionStage.js';
import StudentPageSkeleton from '../StudentPageSkeleton.jsx';
import StudentPageState from '../StudentPageState.jsx';
import ExtensionApplicationView from './ExtensionApplicationView.jsx';
import ExtensionEligibilityPanel from './ExtensionEligibilityPanel.jsx';
import ExtensionHistoryList from './ExtensionHistoryList.jsx';
import ExtensionStartPanel from './ExtensionStartPanel.jsx';

/** Isi satu tab tahap: pengajuan berjalan, atau kelayakan dan formulir awal. */
export default function ExtensionStagePanel({ stage }) {
  const state = useExtensionStage(stage);
  const { eligibility, list, detail } = state;

  if (eligibility.isPending) return <StudentPageSkeleton page="pengajuan" label={`Memuat perpanjangan ${stage}`} />;
  if (eligibility.isError) {
    return <ErrorBanner title={`Gagal Memuat Perpanjangan ${stage}`} message={extensionErrorMessage(eligibility.error)}
      onRetry={() => eligibility.refetch()} retrying={eligibility.isFetching} />;
  }

  const hasApplication = state.applicationId !== null;
  const showApplication = hasApplication && !state.waitingForSemester;
  const { canViewSchedule, reasons = [] } = eligibility.data;
  const completed = reasons.some(({ code }) => code === 'STAGE_COMPLETED');
  const description = completed ? `${stage} sudah selesai.` : reasons.map(({ message }) => message).join(' ');
  return (
    <div className="space-y-6">
      {canViewSchedule ? (
        <ExtensionEligibilityPanel stage={stage} eligibility={eligibility.data} showReasons={!showApplication} />
      ) : (
        <StudentPageState title={`Perpanjangan ${stage} ${completed ? 'Tidak Diperlukan' : 'Belum Tersedia'}`}
          description={description} />
      )}
      {showApplication && detail.isPending && (
        <StudentPageSkeleton page="pengajuan" label={`Memuat draf perpanjangan ${stage}`} />
      )}
      {showApplication && detail.isError && (
        <ErrorBanner title="Detail pengajuan gagal dimuat" message={extensionErrorMessage(detail.error)}
          onRetry={() => detail.refetch()} retrying={detail.isFetching} />
      )}
      {showApplication && detail.data && <ExtensionApplicationView stage={stage} detail={detail.data} actions={state} />}
      {!hasApplication && eligibility.data.eligible && (
        <ExtensionStartPanel stage={stage} eligibility={eligibility.data} createDraft={state.createDraft} />
      )}
      <ExtensionHistoryList stage={stage} items={(list.data?.items ?? []).filter((item) => !showApplication || item.id !== state.applicationId)} />
    </div>
  );
}
