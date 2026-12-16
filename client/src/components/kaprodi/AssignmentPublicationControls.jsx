import { IconCheckCircle, IconExclamationTriangle, IconSpinner } from '../common/Icons.jsx';

export function AssignmentPublicationFooter({ label, status, assigned, canAssign, publication, onClose }) {
  return (
    <footer className="shrink-0 space-y-2 border-t border-line bg-white px-3 py-3 sm:px-5">
      {publication.error && <p role="alert" className="text-xs text-danger">{publication.error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
          {assigned ? <IconCheckCircle className="size-3.5 shrink-0 text-emerald-600" />
            : <IconExclamationTriangle className="size-3.5 shrink-0 text-amber-600" />}
          {status}
        </p>
        <div className="ml-auto flex max-w-full shrink-0 items-center gap-2">
          <button type="button" onClick={onClose} disabled={publication.busy}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-white px-3 text-xs font-semibold text-secondary hover:bg-subtle disabled:opacity-50 sm:px-4">
            Tutup
          </button>
          {canAssign && (
            <button type="button" onClick={publication.publish} disabled={!publication.canPublish || publication.busy}
              aria-busy={publication.publishing}
              className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-brand px-3 text-xs font-semibold text-white enabled:hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 sm:px-4">
              {publication.publishing ? <IconSpinner className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
                : <IconCheckCircle className="size-3.5 shrink-0" />}
              Tetapkan {label}
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}

export function AssignmentPublicationReason({ label, publication, placeholder }) {
  return (
    <label className="grid gap-2 rounded-xl border border-line bg-white p-4 text-xs font-medium text-ink">
      Alasan perubahan {label} aktif
      <textarea value={publication.reason} onChange={(event) => publication.setReason(event.target.value)}
        maxLength={2000} required rows={2} disabled={publication.busy} placeholder={placeholder}
        className="w-full rounded-lg border border-line px-3 py-2 font-normal" />
    </label>
  );
}
