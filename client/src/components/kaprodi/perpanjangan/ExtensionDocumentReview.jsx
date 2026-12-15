import { useState } from 'react';
import ExtensionSection from './ExtensionSection.jsx';
import { IconCheckCircle, IconDocumentText, IconExclamationTriangle } from '../../common/Icons.jsx';
import { documentRows } from '../../../utils/kaprodiPerpanjangan.js';

function DocumentRow({ row, locked, busy, onExamine, onDownload }) {
  const { file, name, rule } = row;
  const [correcting, setCorrecting] = useState(false);
  const [note, setNote] = useState('');
  const status = file?.status_pemeriksaan;

  async function submitCorrection() {
    if (await onExamine(file.id, { status: 'BELUM_OK', note: note.trim() })) { setCorrecting(false); setNote(''); }
  }

  return (
    <li className="rounded-xl border border-slate-900/[0.06] bg-slate-50/70 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <IconDocumentText className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-ink truncate">{name}{rule.is_wajib ? '' : ' (opsional)'}</p>
            <p className="text-[10px] text-muted truncate">{file ? file.dokumen.nama_file_asli : 'Belum diunggah'}</p>
          </div>
        </div>
        {file && (
          <button type="button" onClick={() => onDownload(file.id, file.dokumen.nama_file_asli)}
            className="rounded-lg border border-slate-900/10 bg-white px-2.5 py-1 text-xs font-semibold text-secondary hover:text-ink hover:bg-slate-100 cursor-pointer shrink-0">
            Lihat
          </button>
        )}
      </div>
      {file && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={locked || busy || status === 'OK_LENGKAP'}
            onClick={() => onExamine(file.id, { status: 'OK_LENGKAP', note: '' })}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold disabled:cursor-not-allowed ${
              status === 'OK_LENGKAP' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-900/10 bg-white text-secondary hover:text-ink'}`}>
            <IconCheckCircle className="size-3" /> Lengkap
          </button>
          <button type="button" disabled={locked || busy || status === 'BELUM_OK'} onClick={() => setCorrecting(true)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold disabled:cursor-not-allowed ${
              status === 'BELUM_OK' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-slate-900/10 bg-white text-secondary hover:text-ink'}`}>
            <IconExclamationTriangle className="size-3" /> Perlu Perbaikan
          </button>
          {status === 'BELUM_OK' && file.catatan_pemeriksaan && (
            <p className="w-full text-[11px] text-rose-700">Catatan: {file.catatan_pemeriksaan}</p>
          )}
        </div>
      )}
      {correcting && (
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold text-ink" htmlFor={`note-${file.id}`}>Catatan perbaikan (wajib)</label>
          <textarea id={`note-${file.id}`} value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={2000}
            className="w-full rounded-lg border border-line p-2 text-xs" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCorrecting(false)} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-secondary cursor-pointer">Batal</button>
            <button type="button" disabled={!note.trim() || busy} onClick={submitCorrection}
              className="rounded-lg bg-brand px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50 cursor-pointer">Simpan</button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Pemeriksaan berkas perpanjangan oleh Kaprodi (tidak ada verifikasi Admin Prodi untuk perpanjangan). */
export default function ExtensionDocumentReview({ detail, locked, busy, onExamine, onDownload }) {
  const rows = documentRows(detail);
  return (
    <ExtensionSection title="Pemeriksaan Berkas">
      {rows.length === 0 ? <p className="text-xs text-muted">Persyaratan dokumen belum dikonfigurasi.</p> : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <DocumentRow key={row.rule.id} row={row} locked={locked} busy={busy} onExamine={onExamine} onDownload={onDownload} />
          ))}
        </ul>
      )}
    </ExtensionSection>
  );
}
