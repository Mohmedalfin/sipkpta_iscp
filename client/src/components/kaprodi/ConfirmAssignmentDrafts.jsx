import ConfirmDialog from '../common/ConfirmDialog.jsx';

export default function ConfirmAssignmentDrafts({ selection, stage, label, currentNames, draftNames }) {
  const { confirmRows, reason, requiresReason, publishing } = selection;
  return (
    <ConfirmDialog
      open={confirmRows.length > 0}
      onClose={selection.closeConfirmation}
      onConfirm={selection.publish}
      loading={publishing}
      confirmDisabled={requiresReason && !reason.trim()}
      badge=""
      title={`Tetapkan ${label} (${confirmRows.length})`}
      description={`Periksa penugasan resmi tahap ${stage} yang akan disimpan.`}
      confirmLabel={`Tetapkan ${label}`}
    >
      <ul className="mt-4 max-h-56 w-full space-y-3 overflow-auto rounded-lg border border-line p-3 text-left text-sm">
        {confirmRows.map((row) => (
          <li key={row.id}>
            <p className="font-semibold text-ink">{row.mahasiswa.nama_lengkap}</p>
            <p className="text-xs text-secondary">{row.periode_akademik.tahun_ajaran} · {row.periode_akademik.semester}</p>
            {currentNames(row) && <p className="text-xs text-secondary">Aktif · {currentNames(row)}</p>}
            <p className="text-xs text-ink">Akan ditetapkan · {draftNames(row)}</p>
          </li>
        ))}
      </ul>
      {requiresReason && (
        <label className="mt-4 grid w-full gap-1 text-left text-sm font-medium text-ink">
          Alasan perubahan {label.toLowerCase()} aktif
          <textarea value={reason} onChange={(event) => selection.setReason(event.target.value)} maxLength={2000}
            disabled={publishing} rows={3} className="rounded-lg border border-line p-2" />
        </label>
      )}
    </ConfirmDialog>
  );
}
