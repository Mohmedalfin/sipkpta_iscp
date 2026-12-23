const METRICS = [
  ['pengajuan_dinilai', 'Pengajuan dinilai'],
  ['putaran_review', 'Putaran review'],
  ['layak_tanpa_revisi', 'Layak tanpa revisi'],
  ['menunggu_revisi', 'Menunggu revisi'],
];

export default function ReviewHistorySummary({ summary }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line @3xl/riwayat:grid-cols-4">
      {METRICS.map(([key, label]) => (
        <div key={key} className="bg-white px-5 py-3.5">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="text-2xl font-bold tabular-nums text-ink">{summary[key]}</dd>
        </div>
      ))}
    </dl>
  );
}
