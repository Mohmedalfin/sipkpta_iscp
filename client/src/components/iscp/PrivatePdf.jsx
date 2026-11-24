import { lazy, Suspense, useEffect, useState } from 'react';
import { apiBlobErrorMessage } from '../../services/apiError.js';
import { iscpPdf } from '../../services/iscp.js';
import { secondaryClass } from './WorkspaceUi.jsx';

const PdfPreview = lazy(() => import('../common/PdfPreview.jsx'));

export default function PrivatePdf({ path, params, name = 'dokumen.pdf' }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(null);
  const stage = params?.tahap;
  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    let url;
    iscpPdf(path, controller.signal, stage ? { tahap: stage } : undefined).then((blob) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setView({ url, path });
    }).catch(async (error) => {
      if (controller.signal.aborted) return;
      const message = await apiBlobErrorMessage(error, { fallback: 'PDF gagal dimuat.' });
      if (!controller.signal.aborted) setView({ error: message, path });
    });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [open, path, stage]);
  return <div className="space-y-2">
    <button className={secondaryClass} type="button" aria-expanded={open} onClick={() => {
      setView(null);
      setOpen(!open);
    }}>{open ? 'Tutup pratinjau' : 'Buka PDF'}</button>
    {open && (view?.path !== path ? <p role="status" className="text-sm text-muted">Memuat PDF</p>
      : view.error ? <p role="alert" className="text-sm text-rose-700">{view.error}</p>
        : <>
          <a href={view.url} download={name} className="ml-3 text-sm font-semibold text-brand underline">Unduh PDF</a>
          <div className="h-96 overflow-hidden rounded-xl border border-line">
            <Suspense fallback={<p role="status">Menyiapkan pratinjau PDF</p>}><PdfPreview url={view.url} title={name} /></Suspense>
          </div>
        </>)}
  </div>;
}
