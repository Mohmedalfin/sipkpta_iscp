import { IconSpinner } from '../../common/Icons.jsx';
import ProgressBar from '../../common/ProgressBar.jsx';
import { primaryClass } from '../../common/WorkspaceUi.jsx';
import { documentProgress } from '../../../utils/perpanjangan.js';

/** Ringkasan kelengkapan berkas dan tombol kirim. */
export default function ExtensionSubmitPanel({ detail, editable, correction, submitting, onSubmit }) {
  const { total, done, missing } = documentProgress(detail);
  const ready = editable && missing.length === 0;

  return (
    <section aria-labelledby="perpanjangan-kirim" className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-2xs">
      <div className="flex items-center justify-between">
        <h3 id="perpanjangan-kirim" className="text-sm font-bold text-ink sm:text-base">Kelengkapan Berkas</h3>
        <span className="font-mono text-xs font-bold text-ink">{done}/{total}</span>
      </div>
      <ProgressBar value={done} max={Math.max(total, 1)} label="Kelengkapan berkas wajib"
        valueText={`${done} dari ${total} berkas wajib terunggah`} className="block h-1.5 w-full" />
      {missing.length > 0 && (
        <ul className="space-y-1 text-xs text-secondary">
          {missing.map((rule) => <li key={rule.id}>• {rule.jenis_dokumen.nama_jenis} belum diunggah</li>)}
        </ul>
      )}
      {editable ? (
        <button type="button" disabled={!ready || submitting} onClick={onSubmit}
          className={`${primaryClass} w-full gap-2`}>
          {submitting && <IconSpinner className="size-4 animate-spin" />}
          {correction ? 'Kirim Perbaikan Berkas' : 'Kirim ke Kaprodi'}
        </button>
      ) : (
        <p className="rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-secondary">
          Pengajuan sedang diproses dan tidak dapat diubah.
        </p>
      )}
    </section>
  );
}
