import ProgressBar from '../../common/ProgressBar.jsx';
import { IconCheck, IconSpinner } from '../../common/Icons.jsx';

export default function ApplicationEligibilityCard({
  checklistItems,
  integrityStatement,
  setujuPernyataan,
  canDeclare = true,
  onTogglePernyataan,
  onSaveDraft,
  onSubmitPengajuan,
  canSubmit,
  canSave = true,
  submitLabel,
  saveLabel = 'Simpan Draf',
  closedMessage,
  isSaving,
  isSubmitting,
  readOnly,
  children,
}) {
  const completedCount = checklistItems.filter((item) => item.completed).length;

  return (
    <div className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-2xs">
      {/* Header Checklist */}
      <div className="flex justify-end">
        <h3 className="sr-only">Kelayakan Pengajuan</h3>
        <span className="font-mono text-xs font-bold text-ink">
          {completedCount}/{checklistItems.length}
        </span>
      </div>

      {/* Progress Bar */}
      <ProgressBar value={completedCount} max={checklistItems.length} label="Progres kelayakan pengajuan"
        valueText={`${completedCount} dari ${checklistItems.length} syarat terpenuhi`} className="block h-1.5 w-full" />

      {/* Checklist List */}
      <ul className="space-y-2.5 text-xs">
        {checklistItems.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-2">
            <span
              className={
                item.completed
                  ? 'text-ink font-medium'
                  : 'text-secondary'
              }
            >
              {item.label}
            </span>
            <span className="sr-only">{item.completed ? 'Terpenuhi' : 'Belum terpenuhi'}</span>
            <span className={'grid size-4 shrink-0 place-items-center rounded-full border ' + (item.completed
              ? 'border-brand bg-brand text-white'
              : 'border-line bg-white text-muted')}>
              <IconCheck className="size-2.5" />
            </span>
          </li>
        ))}
      </ul>

      {!readOnly && (
        <>
          {/* Pernyataan Integritas */}
          <div className="border-t border-line pt-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={setujuPernyataan}
                onChange={(e) => onTogglePernyataan?.(e.target.checked)}
                disabled={!canDeclare || isSubmitting || isSaving}
                className="mt-0.5 size-4 rounded border-line text-brand focus:ring-brand"
              />
              <span className="text-[11px] text-secondary leading-snug">
                {integrityStatement}
              </span>
            </label>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            {/* Simpan Draf */}
            <button
              type="button"
              disabled={!canSave || isSaving || isSubmitting}
              onClick={onSaveDraft}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-brand" />
                  <span>Menyimpan Draf...</span>
                </>
              ) : (
                <span>{saveLabel}</span>
              )}
            </button>

            {/* Kirim Pengajuan */}
            <button
              type="button"
              disabled={!canSubmit || isSubmitting || isSaving}
              onClick={onSubmitPengajuan}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-3 py-2.5 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-white" />
                  <span>Mengirim Pengajuan...</span>
                </>
              ) : (
                <span>{submitLabel}</span>
              )}
            </button>
          </div>

          {closedMessage && (
            <p className="text-[11px] text-center text-danger font-medium">
              {closedMessage}
            </p>
          )}
        </>
      )}
      {children}
    </div>
  );
}
