/**
 * Kartu ringkasan antrean Kaprodi yang berfungsi sebagai filter cepat.
 * Gaya mengikuti ReviewerSummaryCards / PembimbingSummaryCards.
 *
 * @param {{ id: string, title: string, desc: string, count: number, icon: Function, iconColor: string }[]} cards
 * @param {string} activeFilter - id kartu aktif
 * @param {Function} onSelectFilter - menerima id kartu, atau 'ALL' bila kartu aktif diklik lagi
 */
export default function SummaryCards({ cards, activeFilter, onSelectFilter, loading = false }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
      {cards.map(({ id, title, desc, count, icon: Icon, iconColor }) => {
        const isActive = activeFilter === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectFilter(isActive ? 'ALL' : id)}
            disabled={loading}
            aria-pressed={isActive}
            className={`group text-left rounded-[18px] border bg-white/75 backdrop-blur-sm p-4 sm:p-5 shadow-none transition-all duration-200 cursor-pointer disabled:cursor-not-allowed ${
              isActive
                ? 'border-slate-900/30 bg-white/95 ring-1.5 ring-slate-900/15 shadow-xs'
                : 'border-slate-900/[0.08] hover:bg-white hover:border-slate-900/[0.15]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <Icon className={`size-6 sm:size-7 shrink-0 ${iconColor}`} />
              <span className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight font-mono">{count}</span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-ink leading-snug">{title}</p>
            <p className="mt-0.5 text-[11px] text-muted leading-tight line-clamp-1">{desc}</p>
          </button>
        );
      })}
    </div>
  );
}
