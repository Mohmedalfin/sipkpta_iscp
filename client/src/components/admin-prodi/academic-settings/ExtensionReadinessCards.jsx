import { IconCheckCircle, IconExclamationCircle } from '../../common/Icons.jsx';

const LANES = [
  { choice: 'LANJUT', title: 'Jalur Lanjut', note: 'Judul lama dan proposal historis, tanpa review reviewer.' },
  { choice: 'BARU', title: 'Jalur Baru', note: 'Topik dan proposal baru, direview reviewer, diputuskan Kaprodi.' },
];

export default function ExtensionReadinessCards({ lanes, loading, stageCode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" aria-busy={loading}>
      {LANES.map(({ choice, title, note }) => {
        const lane = lanes[choice];
        const ready = Boolean(lane?.ready);
        return (
          <section key={choice} aria-label={`Kesiapan ${title} ${stageCode}`}
            className={`rounded-[18px] border p-4 ${ready ? 'border-emerald-200 bg-emerald-50/50' : 'border-amber-200 bg-amber-50/60'}`}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">{title}</h3>
              <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${ready ? 'border-emerald-200 bg-emerald-100/60 text-emerald-800' : 'border-amber-200 bg-amber-100/60 text-amber-900'}`}>
                {loading ? 'Memeriksa…' : ready ? 'Siap menerima pengajuan' : 'Belum siap'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-secondary">{note}</p>
            <ul className="mt-2.5 space-y-1 text-xs text-slate-700">
              {(lane?.checks ?? []).map((check) => (
                <li key={check.label} className="flex items-start gap-2">
                  {check.ok
                    ? <IconCheckCircle className="size-4 shrink-0 text-emerald-600" />
                    : <IconExclamationCircle className="size-4 shrink-0 text-amber-600" />}
                  <span>{check.label}</span>
                </li>
              ))}
            </ul>
            {!loading && !ready && (
              <p className="mt-2.5 text-[11px] font-medium text-amber-900">
                Mahasiswa belum dapat mengirim perpanjangan {stageCode} pada jalur ini.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
