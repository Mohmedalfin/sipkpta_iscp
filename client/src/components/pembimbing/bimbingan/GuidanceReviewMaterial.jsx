import { useState } from 'react';
import useSupervisorBimbinganAttachment from '../../../hooks/useSupervisorBimbinganAttachment.js';
import { triggerBlobDownload } from '../../../services/bimbinganPembimbing.js';
import PdfPreview from '../../common/PdfPreview.jsx';
import { IconArrowDownTray, IconDocumentText, IconExclamationTriangle, IconPaperClip, IconSpinner } from '../../common/Icons.jsx';
import { formatFileSize } from '../../../utils/bimbinganFormat.js';

export default function GuidanceReviewMaterial({ bimbinganId, attachments, stage, topicTitle, summary, hidden }) {
  const [preferredAttachmentId, setPreferredAttachmentId] = useState(null);
  const selectedAttachmentId = attachments.find((attachment) => attachment.id === preferredAttachmentId)?.id ??
    attachments[0]?.id;
  const pdfState = useSupervisorBimbinganAttachment(bimbinganId, selectedAttachmentId, stage);

  return (
    <section
      className={`flex-1 lg:flex-none min-h-0 h-full w-full lg:w-[56%] xl:w-[58%] flex flex-col border-b lg:border-b-0 lg:border-r border-slate-900/[0.08] bg-white overflow-hidden ${
        hidden ? 'hidden lg:flex' : 'flex'
      }`}
    >
      {/* Topik dan ringkasan materi */}
      <div className="p-4 border-b border-slate-900/[0.08] bg-slate-50/50 shrink-0 space-y-2.5">
        {topicTitle && (
          <div className="flex items-start gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted shrink-0 mt-0.5">
              Topik {stage}:
            </span>
            <p className="text-xs font-semibold text-ink leading-relaxed">
              {topicTitle}
            </p>
          </div>
        )}

        <div className="bg-white rounded-xl p-3 border border-slate-900/[0.06] shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-1 text-[11px]">
            <span className="font-semibold text-secondary flex items-center gap-1.5">
              <IconDocumentText className="size-3.5 text-muted" />
              Ringkasan Materi Konsultasi
            </span>
            <span className="text-[10px] text-muted">
              {summary?.length || 0} karakter
            </span>
          </div>
          <p className="text-xs text-ink/90 whitespace-pre-wrap leading-relaxed max-h-24 overflow-y-auto">
            {summary || (
              <span className="italic text-muted">Tidak ada catatan ringkasan materi.</span>
            )}
          </p>
        </div>
      </div>

      {/* Subheader Berkas Lampiran PDF */}
      <div className="px-4 py-2 border-b border-slate-900/[0.08] bg-white flex items-center justify-between gap-3 shrink-0 flex-wrap min-h-[42px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-secondary flex items-center gap-1">
            <IconPaperClip className="size-3.5 text-muted shrink-0" />
            Lampiran ({attachments.length}):
          </span>
          {attachments.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-md py-0.5">
              {attachments.map((att, idx) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => setPreferredAttachmentId(att.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 border ${
                    selectedAttachmentId === att.id
                      ? 'bg-slate-900 text-white border-slate-900 font-semibold shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200/80 text-secondary border-slate-200 font-medium'
                  }`}
                >
                  <span>Berkas #{idx + 1}</span>
                  <span className="text-[10px] opacity-75">({formatFileSize(att.ukuran_bytes)})</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {pdfState.blob && (
          <button
            type="button"
            onClick={() => triggerBlobDownload(pdfState.blob, pdfState.filename)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/10 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer shadow-2xs shrink-0"
            title="Unduh berkas PDF ini"
          >
            <IconArrowDownTray className="size-3 text-muted" />
            <span>Unduh PDF</span>
          </button>
        )}
      </div>

      {/* Penampil PDF Canvas Previewer */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 bg-slate-100/60">
        {attachments.length === 0 ? (
          <div className="h-full min-h-56 flex flex-col items-center justify-center p-6 text-center rounded-xl border border-dashed border-slate-200 bg-white">
            <div className="size-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
              <IconPaperClip className="size-5" />
            </div>
            <p className="text-xs font-bold text-ink">Tidak Ada Berkas Lampiran</p>
            <p className="text-[11px] text-muted max-w-sm mt-1">
              Sesi konsultasi ini tidak menyertakan dokumen PDF. Telaah dapat dilakukan berdasarkan catatan materi di atas.
            </p>
          </div>
        ) : pdfState.loading ? (
          <div className="flex h-full min-h-56 items-center justify-center gap-2 text-xs text-muted">
            <IconSpinner className="size-5 animate-spin text-brand" />
            <span>Memuat pratinjau dokumen…</span>
          </div>
        ) : pdfState.error ? (
          <div className="h-full min-h-56 flex flex-col items-center justify-center p-6 text-center rounded-xl border border-slate-200 bg-white">
            <IconExclamationTriangle className="size-7 text-amber-500 mb-2" />
            <p className="text-xs font-bold text-ink">Pratinjau PDF Gagal Dimuat</p>
            <p className="text-[11px] text-muted mt-1 max-w-sm">{pdfState.error}</p>
          </div>
        ) : pdfState.url ? (
          <PdfPreview url={pdfState.url} title={pdfState.filename} />
        ) : null}
      </div>
    </section>
  );
}
