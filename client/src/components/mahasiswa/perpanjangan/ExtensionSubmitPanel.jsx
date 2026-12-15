import ProgressBar from '../../common/ProgressBar.jsx';
import { documentProgress } from '../../../utils/perpanjangan.js';

/** Ringkasan kelengkapan berkas untuk pengajuan yang sudah tidak dapat diubah. */
export default function ExtensionSubmitPanel({ detail }) {
  const { total, done } = documentProgress(detail);

  return (
    <section aria-labelledby="perpanjangan-kirim" className="space-y-4 rounded-xl border border-line bg-white p-5 shadow-2xs">
      <div className="flex items-center justify-between">
        <h3 id="perpanjangan-kirim" className="text-sm font-bold text-ink sm:text-base">Kelengkapan Berkas</h3>
        <span className="font-mono text-xs font-bold text-ink">{done}/{total}</span>
      </div>
      <ProgressBar value={done} max={Math.max(total, 1)} label="Kelengkapan berkas wajib"
        valueText={`${done} dari ${total} berkas wajib terunggah`} className="block h-1.5 w-full" />
      <p className="rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-secondary">
        Pengajuan sedang diproses dan tidak dapat diubah.
      </p>
    </section>
  );
}
