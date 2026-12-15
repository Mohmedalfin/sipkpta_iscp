/** Satu isian rincian usulan (ikon, label, nilai). */
function DetailItem({ icon: Icon, label, children, highlighted = false }) {
  const surfaceClass = highlighted ? 'border-brand/25 bg-brand-soft/60' : 'border-line bg-white';
  return (
    <div className={'min-w-0 rounded-lg border p-3.5 ' + surfaceClass}>
      <dt className="flex items-start gap-2 text-xs leading-5 font-medium text-secondary">
        <Icon className="mt-0.5 size-4 shrink-0 text-brand-pressed" />
        <span>{label}</span>
      </dt>
      <dd className="mt-1.5 wrap-anywhere text-sm leading-snug font-medium text-ink">{children}</dd>
    </div>
  );
}

/** Kartu rincian data usulan; `items` berisi {key, icon, label, value, highlighted}. */
export default function DetailSection({ ariaLabel, title, items }) {
  return (
    <section aria-label={ariaLabel} className="rounded-xl border border-line bg-white p-5 sm:p-6 shadow-2xs">
      <h3 className="text-sm font-bold text-ink sm:text-base">{title}</h3>
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map(({ key, icon, label, value, highlighted }) => (
          <DetailItem key={key} icon={icon} label={label} highlighted={highlighted}>{value}</DetailItem>
        ))}
      </dl>
    </section>
  );
}
