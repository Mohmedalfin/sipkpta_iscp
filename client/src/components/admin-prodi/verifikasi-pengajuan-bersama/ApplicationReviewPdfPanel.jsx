import { lazy, Suspense, useEffect, useState } from 'react';
import { IconArrowDownTray, IconSpinner } from '../../common/Icons.jsx';

const PdfPreview = lazy(() => import('../../common/PdfPreview.jsx'));

export default function ApplicationReviewPdfPanel({ pengajuanId, activeDoc, downloadDocument, panelRef }) {
  const selectedDocId = activeDoc?.id;
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(Boolean(selectedDocId));
  const [previewError, setPreviewError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setPreviewUrl(null);
    if (!pengajuanId || !selectedDocId) return;

    const request = new AbortController();
    const { signal } = request;
    let objectUrl;
    setPreviewLoading(true);
    setPreviewError('');

    downloadDocument(pengajuanId, selectedDocId, { signal })
      .then((blob) => {
        if (signal.aborted) return;
        objectUrl = window.URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (signal.aborted) return;
        setPreviewError('Gagal memuat pratinjau dokumen PDF.');
      })
      .finally(() => {
        if (!signal.aborted) setPreviewLoading(false);
      });

    return () => {
      request.abort();
      if (objectUrl) window.URL.revokeObjectURL(objectUrl);
    };
  }, [pengajuanId, selectedDocId, downloadDocument, retry]);

  return (
    <div ref={panelRef} className="w-full min-h-[55vh] md:min-h-0 md:w-1/2 md:h-full flex flex-col bg-slate-100">
      <div className="p-3 border-b border-line bg-white flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-ink truncate max-w-sm">
          {activeDoc?.dokumen?.nama_file_asli || 'Dokumen PDF'}
        </span>
        {previewUrl && (
          <a
            href={previewUrl}
            download={activeDoc?.dokumen?.nama_file_asli || 'Dokumen.pdf'}
            className="inline-flex shrink-0 items-center gap-1 text-brand font-semibold hover:underline"
          >
            <IconArrowDownTray className="size-3.5" />
            <span>Unduh PDF</span>
          </a>
        )}
      </div>

      <div className="flex-1 overflow-hidden relative">
        {previewLoading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-secondary text-xs">
            <IconSpinner className="size-6 animate-spin text-brand" />
            <span>Memuat pratinjau dokumen...</span>
          </div>
        ) : previewError ? (
          <div className="h-full flex flex-col items-center justify-center p-6 gap-2 text-center text-xs text-secondary">
            <p className="font-semibold text-danger">{previewError}</p>
            <button type="button" className="font-semibold text-brand hover:underline" onClick={() => setRetry((value) => value + 1)}>Coba Lagi</button>
          </div>
        ) : previewUrl ? (
          <Suspense
            fallback={
              <div className="h-full flex items-center justify-center">
                <IconSpinner className="size-6 animate-spin text-brand" />
              </div>
            }
          >
            <PdfPreview fileUrl={previewUrl} />
          </Suspense>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-muted">
            Pilih dokumen di sebelah kiri untuk melihat pratinjau.
          </div>
        )}
      </div>
    </div>
  );
}
