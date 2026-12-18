import { IconClock } from '../../common/Icons.jsx';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';

const RESULT = {
  LAYAK: { label: 'Layak', className: 'text-emerald-700' },
  TIDAK_LAYAK: { label: 'Perlu revisi', className: 'text-rose-700' },
};

/**
 * Riwayat putaran telaah oleh reviewer yang sedang login, terbaru di atas.
 *
 * @param {object} props
 * @param {Array} [props.items=[]] Putaran telaah terdahulu.
 */
export default function ReviewHistory({ items = [] }) {
  const rounds = [...items].reverse();
  return (
    <section aria-label="Riwayat telaah saya" className="rounded-xl border border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <IconClock className="size-4.5 shrink-0 text-brand" />Riwayat telaah saya
        </h3>
        <span className="rounded-full bg-subtle px-2.5 py-1 text-xs font-medium tabular-nums text-secondary">{items.length} putaran</span>
      </div>

      {!rounds.length ? (
        <p className="mt-3 text-xs text-muted">Belum ada riwayat telaah pada pengajuan ini.</p>
      ) : (
        <ul className="relative mt-4 before:absolute before:top-2 before:bottom-2 before:left-[4px] before:w-px before:bg-line">
          {rounds.map((item, index) => {
            const result = RESULT[item.hasil_review];
            return (
              <li key={item.id} className="relative pb-4 pl-6 last:pb-0">
                <span aria-hidden="true" className={`absolute top-1.5 left-0 size-2.5 rounded-full ${index === 0 ? 'bg-brand' : 'bg-slate-300'}`} />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-sm font-semibold text-ink">
                    Putaran ke-{item.putaran_ke}
                    {index === 0 && <span className="ml-2 rounded bg-brand-soft px-1.5 py-px align-middle text-[10px] font-semibold text-brand-pressed">Terkini</span>}
                  </p>
                  <time dateTime={item.reviewed_at} className="text-xs tabular-nums text-muted">{formatDateTime(item.reviewed_at)}</time>
                </div>
                {result && <p className={`text-xs font-semibold ${result.className}`}>{result.label}</p>}
                <p className="mt-1.5 border-l-2 border-slate-300 bg-subtle/70 px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words text-secondary">
                  {item.catatan_reviewer || <span className="text-muted italic">Tidak ada catatan tambahan.</span>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
