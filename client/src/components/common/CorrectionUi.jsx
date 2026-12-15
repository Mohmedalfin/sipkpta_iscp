import { useId } from 'react';
import { IconArrowRight, IconArrowUpTray, IconSpinner } from './Icons.jsx';

export function CorrectionHeading({ icon: Icon, id, title, description, badge }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-brand-soft px-4 py-4 sm:px-6">
      <div className="flex min-w-0 items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-brand" />
        <div className="min-w-0">
          <h3 id={id} className="text-base font-bold text-ink">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-secondary">{description}</p>}
        </div>
      </div>
      {badge}
    </header>
  );
}

export function CorrectionNote({ label, children }) {
  if (!children) return null;
  return (
    <div className="min-w-0 border-l-2 border-brand/25 pl-3 text-sm">
      <p className="text-xs font-semibold text-ink">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere] text-secondary">{children}</p>
    </div>
  );
}

export function CorrectionFileField({ title, filename, status, hint, onSelect, disabled, selected }) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-3 py-3 sm:px-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold [overflow-wrap:anywhere] text-ink">{title}</p>
          {status && <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${selected ? 'bg-brand-soft text-brand-pressed' : 'bg-subtle text-secondary'}`}>{status}</span>}
        </div>
        {filename && <p className="text-xs [overflow-wrap:anywhere] text-secondary">{filename}</p>}
        <p id={id} className="text-xs text-secondary">{hint}</p>
      </div>
      <label className="relative ml-auto inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-brand-soft px-2.5 text-xs font-semibold text-brand-pressed hover:bg-blue-100 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 [@media(pointer:coarse)]:min-h-11">
        <IconArrowUpTray className="size-3.5" /> Ganti berkas
        <input type="file" accept=".pdf,application/pdf" className="sr-only" disabled={disabled}
          aria-label={`Ganti berkas ${title}`} aria-describedby={id}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onSelect(file);
            event.target.value = '';
          }} />
      </label>
    </div>
  );
}

export function CorrectionSubmit({ children, busy, disabled, describedBy }) {
  return (
    <button type="submit" disabled={busy || disabled} aria-describedby={describedBy}
      className="inline-flex min-h-[34px] w-fit shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-2.5 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:bg-subtle disabled:text-secondary [@media(pointer:coarse)]:min-h-11">
      {busy ? <>Mengirim… <IconSpinner className="size-3.5 animate-spin" /></>
        : <>{children} <IconArrowRight className="size-3.5" /></>}
    </button>
  );
}
