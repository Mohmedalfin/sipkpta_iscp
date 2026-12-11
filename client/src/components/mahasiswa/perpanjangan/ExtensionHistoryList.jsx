import { QueueRow, panelClass } from '../../common/WorkspaceUi.jsx';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import { EXTENSION_CHOICE_COPY, extensionStatusKey } from '../../../utils/perpanjangan.js';
import ExtensionStatusBadge from './ExtensionStatusBadge.jsx';

/** Daftar seluruh pengajuan perpanjangan milik mahasiswa pada tahap ini. */
export default function ExtensionHistoryList({ stage, items }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="perpanjangan-riwayat" className="overflow-hidden rounded-xl border border-line bg-white shadow-2xs">
      <h2 id="perpanjangan-riwayat" className={`${panelClass} rounded-none border-0 border-b border-line text-sm font-bold text-ink sm:text-base`}>
        Riwayat Perpanjangan {stage}
      </h2>
      <div className="divide-y divide-line">
        {items.map((item) => (
          <QueueRow key={item.id}
            title={`${item.periode_akademik.semester === 'GANJIL' ? 'Ganjil' : 'Genap'} ${item.periode_akademik.tahun_ajaran}`}
            meta={`${EXTENSION_CHOICE_COPY[item.pilihan_topik]?.title ?? item.pilihan_topik} · ${
              item.versi_topik?.judul_penelitian ?? '-'}${item.diajukan_at ? ` · Dikirim ${formatDateTime(item.diajukan_at)}` : ''}`}
            action={<ExtensionStatusBadge status={extensionStatusKey(item)} />} />
        ))}
      </div>
    </section>
  );
}
