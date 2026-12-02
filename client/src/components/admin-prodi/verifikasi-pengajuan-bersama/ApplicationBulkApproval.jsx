import ConfirmDialog from '../../common/ConfirmDialog.jsx';
import { IconCheckCircle } from '../../common/Icons.jsx';

export default function ApplicationBulkApproval({ stage, approval, disabled, copy = {} }) {
  const { selectedIds, confirmation, busy, open, close, approve } = approval;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-secondary" aria-live="polite">
          {selectedIds.length
            ? `${selectedIds.length} ${copy.unit ?? 'pengajuan'} dipilih di halaman ini.`
            : copy.hint ?? 'Buka detail untuk memeriksa berkas dan nilai sebelum memilih pengajuan.'}
        </p>
        <button type="button" onClick={open} disabled={disabled || busy || !selectedIds.length}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
          <IconCheckCircle className="size-4" /> {copy.action ?? 'ACC Administratif Terpilih'}
        </button>
      </div>
      <ConfirmDialog open={Boolean(confirmation.length)} onClose={close} onConfirm={approve} loading={busy}
        title={copy.title ?? `Setujui Pengajuan ${stage} Terpilih?`} confirmLabel={copy.confirm ?? 'ACC Terpilih'}
        description={copy.describe?.(confirmation.length) ?? `Konfirmasi bahwa berkas dan nilai ${confirmation.length} pengajuan berikut sudah diperiksa. Jika ada pengajuan yang gagal divalidasi, seluruh batch dibatalkan.`}>
        <ul className="max-h-40 w-full space-y-2 overflow-y-auto text-left text-xs text-secondary">
          {confirmation.map(({ id, name, nim }) => (
            <li key={id} className="rounded-lg bg-subtle px-3 py-2">
              <span className="font-semibold text-ink">{name || `${copy.fallback ?? 'Pengajuan'} #${id}`}</span>
              {nim && <span className="ml-2 font-mono">{nim}</span>}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </>
  );
}
