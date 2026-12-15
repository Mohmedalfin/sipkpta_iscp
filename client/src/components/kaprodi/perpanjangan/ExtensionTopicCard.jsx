import ExtensionSection from './ExtensionSection.jsx';
import { topicLabel } from '../../../utils/kaprodiPerpanjangan.js';

function Field({ label, value }) {
  return (
    <div>
      <p className="text-[11px] text-muted mb-0.5">{label}</p>
      <p className="text-xs font-semibold text-ink leading-snug">{value || '-'}</p>
    </div>
  );
}

/** Topik perpanjangan; untuk topik baru ditampilkan berdampingan dengan topik tahap sebelumnya. */
export default function ExtensionTopicCard({ detail }) {
  const isNew = detail.pilihan_topik === 'BARU';
  return (
    <ExtensionSection title="Topik Perpanjangan"
      aside={<span className="rounded-full border border-line bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-secondary">{topicLabel(detail.pilihan_topik)}</span>}>
      <Field label={isNew ? 'Judul Baru' : 'Judul (dilanjutkan)'} value={detail.versi_topik?.judul_penelitian} />
      <Field label="Instansi / Objek" value={detail.versi_topik?.objek_penelitian} />
      {isNew && (
        <div className="rounded-xl border border-slate-900/[0.06] bg-slate-50/70 p-3">
          <Field label="Judul Sebelumnya" value={detail.sebelumnya?.versi_topik?.judul_penelitian} />
        </div>
      )}
    </ExtensionSection>
  );
}
