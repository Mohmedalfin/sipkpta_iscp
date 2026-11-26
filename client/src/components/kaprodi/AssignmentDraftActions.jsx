export default function AssignmentDraftActions({ label, selectedCount, selectingReady, loading, onSelectReady, onOpenPublish }) {
  return (
    <>
      <button type="button" onClick={onSelectReady} disabled={loading || selectingReady}
        className="rounded-xl border border-line px-3 py-2 text-xs font-medium text-slate-100 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50">
        {selectingReady ? 'Memuat draf…' : 'Pilih Draf'}
      </button>
      <button type="button" onClick={onOpenPublish} disabled={!selectedCount || selectingReady || loading}
        className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50">
        Tetapkan {label} ({selectedCount})
      </button>
    </>
  );
}
