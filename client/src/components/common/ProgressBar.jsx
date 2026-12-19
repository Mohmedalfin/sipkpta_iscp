/** Bilah progres aksesibel; `className` menentukan tinggi/tata letak (default `h-2`), `barClassName` warna isi (default `bg-brand`); `label` dan `valueText` wajib agar nilai tidak hanya dibaca dari warna. */
export default function ProgressBar({ value, max, label, valueText, className = 'h-2', barClassName = 'bg-brand' }) {
  const current = Math.min(Math.max(value, 0), max);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={current}
      aria-valuetext={valueText} className={'min-w-0 flex-1 overflow-hidden rounded-full bg-subtle ' + className}>
      <div className={`h-full rounded-full ${barClassName} motion-safe:transition-all motion-safe:duration-300`} style={{ width: `${max > 0 ? (current / max) * 100 : 0}%` }} />
    </div>
  );
}
