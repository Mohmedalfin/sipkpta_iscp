import { IconBriefcase, IconDocumentText, IconInformationCircle } from '../../common/Icons.jsx';

function TopicDetail({ icon: Icon, label, value, emptyLabel }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-xs font-medium text-muted">{label}</dt>
        <dd className="mt-0.5 wrap-anywhere text-sm leading-snug text-ink">{value || emptyLabel}</dd>
      </div>
    </div>
  );
}

export default function ExtensionPreviousTopic({ stage, title, object, proposalName }) {
  return (
    <section aria-labelledby="perpanjangan-topik-lama" className="rounded-xl border border-line bg-white p-5 shadow-xs sm:p-6">
      <h3 id="perpanjangan-topik-lama" className="text-sm font-bold tracking-tight text-ink sm:text-base">
        Topik {stage} yang Dilanjutkan
      </h3>
      <dl className="mt-4">
        <div className="rounded-lg border border-brand/15 bg-brand-soft/60 px-4 py-3">
          <dt className="text-xs font-medium text-brand-pressed">Judul Penelitian</dt>
          <dd className="mt-1 wrap-anywhere text-base font-semibold leading-snug text-ink">
            {title || 'Judul belum tersedia'}
          </dd>
        </div>
        <div className="grid gap-3 px-1 pt-4 sm:grid-cols-2 sm:gap-5">
          <TopicDetail icon={IconBriefcase} label="Objek / Mitra" value={object} emptyLabel="Belum dicantumkan" />
          <TopicDetail icon={IconDocumentText} label="Proposal Asal" value={proposalName} emptyLabel="Berkas belum tersedia" />
        </div>
      </dl>
      <p className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-xs leading-relaxed text-secondary">
        <IconInformationCircle className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
        Topik dan proposal mengikuti pengajuan sebelumnya.
      </p>
    </section>
  );
}
