import { IconBookOpen, IconChatBubble } from '../../common/Icons.jsx';
import { DetailCard } from '../../common/BimbinganDetailParts.jsx';

export default function BimbinganDetailMaterial({ summary, topic, stageLabel }) {
  return (
    <DetailCard icon={IconChatBubble} title="Materi konsultasi"
      meta={summary ? `${summary.length.toLocaleString('id-ID')} karakter` : 'Kosong'}>
      {topic && (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-subtle/70 px-3 py-2.5">
          <IconBookOpen className="mt-0.5 size-4 shrink-0 text-brand" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-secondary">Topik {stageLabel}</p>
            <p className="text-sm font-semibold leading-snug text-ink">{topic}</p>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs font-medium text-secondary">Ringkasan</p>
      <div className="mt-1 rounded-lg border border-line bg-subtle/50 px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap text-ink">
        {summary || <span className="italic text-muted">Tidak ada catatan ringkasan materi.</span>}
      </div>
    </DetailCard>
  );
}
