import { useState } from 'react';
import useSupervisorBimbinganAttachment from '../../../hooks/useSupervisorBimbinganAttachment.js';
import { triggerBlobDownload } from '../../../services/bimbinganPembimbing.js';
import { DetailCard } from '../../common/BimbinganDetailParts.jsx';
import PdfPreview, { pdfToolbarClass } from '../../common/PdfPreview.jsx';
import {
  IconArrowDownTray, IconBookOpen, IconChatBubble, IconDocumentText, IconExclamationTriangle, IconPaperClip, IconSpinner,
} from '../../common/Icons.jsx';
import { formatFileSize } from '../../../utils/bimbinganFormat.js';

function AttachmentTabs({ attachments, selectedId, onSelect }) {
  return (
    <div role="tablist" aria-label="Berkas lampiran" className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
      {attachments.map((file) => {
        const active = file.id === selectedId;
        return (
          <button key={file.id} type="button" role="tab" aria-selected={active} onClick={() => onSelect(file.id)}
            className={`inline-flex min-w-0 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              active ? 'bg-brand-soft text-brand-pressed' : 'text-secondary hover:bg-subtle hover:text-ink'}`}>
            <IconDocumentText className="size-4 shrink-0" />
            <span className="max-w-48 truncate">{file.nama_file_asli}</span>
            <span className="tabular-nums opacity-70">{formatFileSize(file.ukuran_bytes)}</span>
          </button>
        );
      })}
    </div>
  );
}

function DownloadButton({ blob, filename }) {
  return (
    <button type="button" onClick={() => triggerBlobDownload(blob, filename)} title="Unduh berkas PDF ini" aria-label="Unduh PDF"
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-line text-secondary hover:text-ink">
      <IconArrowDownTray className="size-4" />
    </button>
  );
}

function DocumentMessage({ icon: Icon, tone = 'text-muted', title, children }) {
  return (
    <div className="grid h-full min-h-56 place-items-center p-6 text-center">
      <div className="max-w-sm">
        <Icon className={`mx-auto size-6 ${tone}`} />
        <p className="mt-2 text-sm font-semibold text-ink">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-secondary">{children}</p>
      </div>
    </div>
  );
}

export default function GuidanceReviewMaterial({ bimbinganId, attachments, stage, topicTitle, summary, hidden }) {
  const [preferredAttachmentId, setPreferredAttachmentId] = useState(null);
  const selectedAttachmentId = attachments.find((attachment) => attachment.id === preferredAttachmentId)?.id ??
    attachments[0]?.id;
  const pdfState = useSupervisorBimbinganAttachment(bimbinganId, selectedAttachmentId, stage);
  const tabs = <AttachmentTabs attachments={attachments} selectedId={selectedAttachmentId} onSelect={setPreferredAttachmentId} />;
  const download = pdfState.blob ? <DownloadButton blob={pdfState.blob} filename={pdfState.filename} /> : null;

  let document;
  if (attachments.length === 0) {
    document = (
      <DocumentMessage icon={IconPaperClip} title="Tidak ada berkas lampiran">
        Sesi ini tidak menyertakan dokumen PDF. Telaah dapat dilakukan berdasarkan ringkasan materi di atas.
      </DocumentMessage>
    );
  } else if (pdfState.url && !pdfState.loading && !pdfState.error) {
    document = <PdfPreview url={pdfState.url} title={pdfState.filename} toolbarStart={tabs} toolbarEnd={download} />;
  } else {
    document = (
      <>
        <div className={pdfToolbarClass}>{tabs}</div>
        {pdfState.loading ? (
          <div className="flex min-h-56 flex-1 items-center justify-center gap-2 text-xs text-muted" role="status">
            <IconSpinner className="size-5 animate-spin text-brand" />
            <span>Memuat pratinjau dokumen…</span>
          </div>
        ) : (
          <DocumentMessage icon={IconExclamationTriangle} tone="text-amber-500" title="Pratinjau PDF gagal dimuat">
            {pdfState.error || 'Pratinjau belum tersedia.'}
          </DocumentMessage>
        )}
      </>
    );
  }

  return (
    <section
      className={`flex-1 lg:flex-none min-h-0 h-full w-full lg:w-[56%] xl:w-[58%] flex-col gap-3 overflow-hidden bg-canvas p-3 sm:p-4 ${
        hidden ? 'hidden lg:flex' : 'flex'
      }`}
    >
      <DetailCard icon={IconChatBubble} title="Materi konsultasi" className="shrink-0"
        meta={`${(summary?.length || 0).toLocaleString('id-ID')} karakter`}>
        {topicTitle && (
          <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-subtle/70 px-3 py-2">
            <IconBookOpen className="mt-0.5 size-4 shrink-0 text-brand" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-secondary">Topik {stage}</p>
              <p className="text-sm font-semibold leading-snug text-ink">{topicTitle}</p>
            </div>
          </div>
        )}
        <p className="mt-3 max-h-28 overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap text-ink">
          {summary || <span className="italic text-muted">Tidak ada catatan ringkasan materi.</span>}
        </p>
      </DetailCard>

      <div className="flex min-h-72 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-100/60">{document}</div>
      </div>
    </section>
  );
}
