import ProgressBar from '../../common/ProgressBar.jsx';
import { IconChartBar } from '../../common/Icons.jsx';
import { DashboardHeading, dashboardPanelClass } from '../../common/WorkspaceUi.jsx';
import { adminQueueProgress, formatQueueCount } from '../../../utils/adminDashboard.js';

function ProgressItem({ queue }) {
  const { unit, doneLabel, emptyText } = queue.progress;
  const ratio = adminQueueProgress(queue);
  const summary = `${formatQueueCount(queue.selesai)} dari ${formatQueueCount(queue.total)} ${unit} ${doneLabel}`;
  return (
    <li className="min-w-0 rounded-xl border border-line p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">{queue.code}</h3>
        {ratio !== null && <span className="text-xs font-semibold tabular-nums text-brand-pressed">{Math.round(ratio * 100)}%</span>}
      </div>
      {ratio !== null ? <>
        <ProgressBar value={queue.selesai} max={queue.total} label={`Progres ${queue.code}`} valueText={summary}
          className="mt-2.5 h-2" />
        <p className="mt-2 text-xs text-secondary">{summary}</p>
      </> : <p className="mt-2.5 text-xs text-secondary">{queue.total === 0 ? emptyText : 'Data belum tersedia.'}</p>}
      {queue.belumLengkap > 0 &&
        <p className="mt-1 text-xs text-muted">{queue.belumLengkap} mahasiswa belum melengkapi dokumen.</p>}
    </li>
  );
}

export default function AdminDashboardProgress({ queues }) {
  return (
    <section className={dashboardPanelClass} aria-label="Progres penyelesaian">
      <DashboardHeading icon={IconChartBar}>Progres Penyelesaian</DashboardHeading>
      <ul className="mt-3 grid gap-3 @min-[520px]/admin-dashboard:grid-cols-2 @min-[1024px]/admin-dashboard:grid-cols-4">
        {queues.map((queue) => <ProgressItem key={queue.code} queue={queue} />)}
      </ul>
      <p className="mt-2 text-xs text-muted">
        Progres Data Diri mencakup seluruh Prodi. Progres pengajuan dihitung dari pengajuan yang masuk pada periode yang dipilih.
      </p>
    </section>
  );
}
