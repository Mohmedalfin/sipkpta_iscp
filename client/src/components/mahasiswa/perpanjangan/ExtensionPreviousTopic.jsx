import { IconDocumentText } from '../../common/Icons.jsx';

/** Topik dan proposal lama yang dipakai pada jalur LANJUT (hanya baca). */
export default function ExtensionPreviousTopic({ stage, title, object, proposalName }) {
  return (
    <section aria-labelledby="perpanjangan-topik-lama" className="rounded-xl border border-line bg-white p-5 shadow-2xs">
      <div className="flex items-center gap-2 border-b border-line pb-3">
        <IconDocumentText className="size-5 shrink-0 text-brand" />
        <h3 id="perpanjangan-topik-lama" className="text-sm font-bold text-ink sm:text-base">Topik {stage} yang Dilanjutkan</h3>
      </div>
      <dl className="mt-4 space-y-3 text-sm">
        <div><dt className="text-xs font-semibold text-muted">Judul</dt><dd className="mt-0.5 font-semibold text-ink">{title || '-'}</dd></div>
        <div><dt className="text-xs font-semibold text-muted">Objek / Mitra</dt><dd className="mt-0.5 text-secondary">{object || '-'}</dd></div>
        <div><dt className="text-xs font-semibold text-muted">Proposal</dt><dd className="mt-0.5 text-secondary">{proposalName || '-'}</dd></div>
      </dl>
      <p className="mt-4 rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-secondary">
        Topik dan proposal mengikuti pengajuan sebelumnya dan tidak dapat diubah pada jalur LANJUT.
      </p>
    </section>
  );
}
