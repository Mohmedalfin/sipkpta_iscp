import { IconExclamationCircle, IconRefresh, IconSearch } from './Icons.jsx';

export default function ContentState({
  title, description, error = false, icon, onAction,
  actionLabel, actionIcon, busy = false,
}) {
  const StateIcon = typeof icon === 'function' ? icon : null;
  return (
    <div role={error ? 'alert' : 'status'} className="mx-auto flex max-w-sm flex-col items-center justify-center text-center">
      <div aria-hidden="true" className={
        'mb-3.5 flex size-12 shrink-0 items-center justify-center rounded-full ' +
        (error ? 'bg-rose-100/80 text-rose-600' : 'bg-subtle text-muted')
      }>
        {StateIcon ? <StateIcon className="size-6" /> : icon ?? (
          error ? <IconExclamationCircle className="size-6" /> : <IconSearch className="size-6" />
        )}
      </div>
      <p className="text-sm font-bold text-ink">{title}</p>
      {description && <p className="mt-1 text-xs leading-relaxed text-secondary">{description}</p>}
      {onAction && (
        <button type="button" onClick={onAction} disabled={busy} className={
          'mt-3.5 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ' +
          (error ? 'bg-brand text-white hover:bg-brand-hover' : 'border border-line bg-white text-secondary hover:bg-subtle hover:text-ink')
        }>
          {actionIcon ?? (error && <IconRefresh className={busy ? 'size-3.5 motion-safe:animate-spin' : 'size-3.5'} aria-hidden="true" />)}
          <span>{actionLabel ?? 'Coba Lagi'}</span>
        </button>
      )}
    </div>
  );
}

export function ContentStatePanel(props) {
  return (
    <div className="rounded-[18px] border border-line bg-white px-4 py-12">
      <ContentState {...props} />
    </div>
  );
}
