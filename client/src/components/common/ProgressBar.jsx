/** Bilah progres aksesibel; `label` dan `valueText` wajib agar nilai tidak hanya dibaca dari warna. */
export default function ProgressBar({ value, max, label, valueText, className = '' }) {
  const current = Math.min(Math.max(value, 0), max);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={current}
      aria-valuetext={valueText} className={'h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-subtle ' + className}>
      <div className="h-full rounded-full bg-brand" style={{ width: `${max > 0 ? (current / max) * 100 : 0}%` }} />
    </div>
  );
}
