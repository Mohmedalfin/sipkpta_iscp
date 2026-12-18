import { IconArrowRight } from './Icons.jsx';
import { BIMBINGAN_STATUS_LABEL } from '../../utils/bimbinganStatus.js';

export const detailCardClass = 'rounded-xl border border-line bg-white p-4';

/** Kartu detail dengan judul berikon polos dan penanda jumlah/keterangan opsional di kanan. */
export function DetailCard({ icon: Icon, title, meta, children, className = '', bare = false }) {
  return (
    <section className={`${bare ? '' : detailCardClass} ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
          <Icon className="size-4.5 shrink-0 text-brand" />
          <span className="truncate">{title}</span>
        </h3>
        {meta && <span className="shrink-0 rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-secondary">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

/** Kutipan teks netral; `tone="note"` memberi tint oranye tipis untuk arahan perbaikan pembimbing. */
export function Quote({ label, children, tone = 'neutral' }) {
  const note = tone === 'note';
  return (
    <div className={`rounded-lg border-l-2 px-3 py-2 ${note ? 'border-amber-300 bg-amber-50/50' : 'border-slate-300 bg-subtle/70'}`}>
      <p className={`text-[11px] font-medium ${note ? 'text-amber-800' : 'text-secondary'}`}>{label}</p>
      <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap text-ink">{children}</p>
    </div>
  );
}

/** Perpindahan status sebagai teks polos: status lama redup, status baru tegas. */
export function StatusTransition({ from, to }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs text-secondary">
      <span>{BIMBINGAN_STATUS_LABEL[from] ?? from}</span>
      <IconArrowRight className="size-3 text-muted" />
      <span className="font-medium text-ink">{BIMBINGAN_STATUS_LABEL[to] ?? to}</span>
    </p>
  );
}
