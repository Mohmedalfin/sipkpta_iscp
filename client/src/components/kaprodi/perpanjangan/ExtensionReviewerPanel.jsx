import { useState } from 'react';
import ExtensionSection from './ExtensionSection.jsx';
import useModalCandidates from '../../../hooks/useModalCandidates.js';
import { kaprodiReviewerKpErrorMessage } from '../../../services/kaprodiReviewerKp.js';
import { reviewRecap } from '../../../utils/kaprodiPerpanjangan.js';

const RESULT_STYLE = {
  LAYAK: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  REVISI: 'border-amber-200 bg-amber-50 text-amber-800',
};

/** Reviewer proposal untuk topik baru: rekap hasil dan penetapan reviewer; tidak dipakai pada jalur LANJUT. */
export default function ExtensionReviewerPanel({ detail, stage, locked, busy, onAssign }) {
  const recap = reviewRecap(detail);
  const [picked, setPicked] = useState([]);
  const candidates = useModalCandidates('reviewer', !locked, detail.id, stage);
  const activeIds = new Set((detail.penugasan_dosen ?? []).filter((item) => item.jenis_penugasan === 'REVIEWER'
    && item.status_penugasan === 'AKTIF').map((item) => item.dosen.id));
  const options = (candidates.data?.items ?? []).filter((item) => !activeIds.has(item.id));
  const toggle = (id) => setPicked((previous) => (previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id]));

  async function assign() {
    if (await onAssign(picked)) setPicked([]);
  }

  return (
    <ExtensionSection title="Reviewer Proposal"
      aside={<span className="text-[11px] font-mono text-muted">{recap.layak}/{recap.total} layak</span>}>
      {recap.rows.length === 0 && <p className="text-xs text-muted">Belum ada reviewer ditugaskan.</p>}
      <ul className="space-y-2">
        {recap.rows.map((row) => (
          <li key={row.id} className="flex items-start justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-ink truncate">{row.name}</p>
              {row.note && <p className="text-[11px] text-secondary">{row.note}</p>}
            </div>
            <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RESULT_STYLE[row.result] ?? 'border-line bg-subtle text-secondary'}`}>
              {row.result ?? 'Belum review'}
            </span>
          </li>
        ))}
      </ul>
      {!locked && (
        <div className="space-y-2 border-t border-slate-900/[0.06] pt-3">
          <p className="text-[11px] font-bold text-muted uppercase tracking-wider">Tambah Reviewer</p>
          {candidates.isPending && <p role="status" className="text-xs text-muted">Memuat kandidat dosen...</p>}
          {candidates.isError && <p role="alert" className="text-xs text-amber-900">
            {kaprodiReviewerKpErrorMessage(candidates.error, 'Kandidat dosen belum dapat dimuat.')}</p>}
          <ul className="max-h-36 overflow-y-auto space-y-1">
            {options.map((item) => (
              <li key={item.id}>
                <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input type="checkbox" checked={picked.includes(item.id)} onChange={() => toggle(item.id)}
                    className="rounded border-slate-900/20 text-brand size-3.5" />
                  {item.nama_lengkap}
                </label>
              </li>
            ))}
          </ul>
          <button type="button" disabled={!picked.length || busy} onClick={assign}
            className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50 cursor-pointer">
            Tetapkan Reviewer ({picked.length})
          </button>
        </div>
      )}
    </ExtensionSection>
  );
}
