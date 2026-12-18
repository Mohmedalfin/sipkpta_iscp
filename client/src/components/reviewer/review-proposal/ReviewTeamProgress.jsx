import ProgressBar from '../../common/ProgressBar.jsx';

/** Ringkasan berapa reviewer aktif yang sudah menyatakan Layak pada proposal terbaru. */
export default function ReviewTeamProgress({ layak = 0, total = 1 }) {
  const summary = `${layak} dari ${total} reviewer menyatakan layak`;
  return (
    <section aria-label="Progres tim reviewer" className="shrink-0 rounded-xl border border-line px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-medium text-secondary">Tim reviewer</span>
        <span className="text-secondary"><b className="font-semibold tabular-nums text-ink">{layak}</b> dari {total} menyatakan layak</span>
      </div>
      <ProgressBar value={layak} max={Math.max(total, 1)} label="Progres kelayakan tim reviewer" valueText={summary} className="mt-2 h-1.5" />
    </section>
  );
}
