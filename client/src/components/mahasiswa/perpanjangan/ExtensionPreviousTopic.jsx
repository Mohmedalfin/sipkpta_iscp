import { SectionHeader } from '../pengajuan-bersama/ApplicationFormParts.jsx';

function TopicDetail({ label, value, emptyLabel }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-secondary">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-sm leading-snug text-ink">{value || emptyLabel}</dd>
    </div>
  );
}

/** Topik pengajuan sebelumnya yang dilanjutkan (hanya baca). */
export default function ExtensionPreviousTopic({ stage, title, object, proposalName, sectionNumber }) {
  return (
    <section aria-labelledby="perpanjangan-topik-lama" className="rounded-xl border border-line bg-white p-5 shadow-2xs sm:p-7">
      <SectionHeader
        id="perpanjangan-topik-lama"
        number={sectionNumber}
        title={`Topik ${stage} yang dilanjutkan`}
        description="Topik dan proposal mengikuti pengajuan sebelumnya."
      />
      <dl className="mt-4 space-y-4">
        <TopicDetail label="Judul penelitian" value={title} emptyLabel="Judul belum tersedia" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TopicDetail label="Objek / mitra" value={object} emptyLabel="Belum dicantumkan" />
          <TopicDetail label="Proposal asal" value={proposalName} emptyLabel="Berkas belum tersedia" />
        </div>
      </dl>
    </section>
  );
}
