import { useState } from 'react';
import { IconArrowDownTray } from '../../common/Icons.jsx';
import { downloadHistoryProposal } from '../../../services/riwayatAkademik.js';
import { downloadBlob } from '../../../utils/downloadBlob.js';
import { HISTORY_STATUS, HISTORY_TYPE_LABELS, formatHistoryDate, guidanceFact, historyPeriodLabel,
  reviewerFact } from '../../../utils/riwayatAkademik.js';

export function HistoryStatusBadge({ attempt }) {
  const status = HISTORY_STATUS[attempt.status];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-secondary">
      <span aria-hidden="true" className={`size-2 rounded-full ${status.dot}`} />
      {status.label}{attempt.selesai_at && ` ${formatHistoryDate(attempt.selesai_at)}`}
    </span>
  );
}

function ProposalDownload({ attempt }) {
  const [state, setState] = useState('idle');
  if (!attempt.proposal_dokumen_id) return <span className="text-sm font-semibold text-muted">Tidak ada</span>;
  async function download() {
    setState('loading');
    try {
      downloadBlob(await downloadHistoryProposal(attempt), `Proposal-${attempt.tahap}-${attempt.id}.pdf`);
      setState('idle');
    } catch {
      setState('error');
    }
  }
  return (
    <>
      <button type="button" onClick={download} disabled={state === 'loading'}
        className="inline-flex min-h-6 items-center gap-1 rounded text-sm font-semibold text-brand-pressed hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60">
        {state === 'loading' ? 'Mengunduh…' : 'Proposal'}<IconArrowDownTray className="size-4" aria-hidden="true" />
      </button>
      {state === 'error' && <p role="alert" className="text-xs text-rose-700">Proposal belum dapat diunduh. Coba lagi.</p>}
    </>
  );
}

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-ink wrap-anywhere">{children}</dd>
    </div>
  );
}

/** Rincian satu pengajuan; `compact` dipakai di dalam daftar layar sempit (judul dan status sudah tampil di atasnya). */
export default function HistoryDetail({ attempt, periods, compact = false }) {
  return (
    <div className={`rounded-lg border border-line bg-canvas ${compact ? 'p-3' : 'px-5 py-4'}`}>
      {!compact && <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-brand-pressed">{attempt.tahap}
            <span className="font-normal text-muted"> / {HISTORY_TYPE_LABELS[attempt.jenis]} · {historyPeriodLabel(periods, attempt.periode_id)}</span>
          </p>
          <HistoryStatusBadge attempt={attempt} />
        </div>
        <h3 className="mt-1.5 text-lg leading-snug font-semibold text-ink">{attempt.judul ?? 'Judul belum tersedia'}</h3>
      </>}
      {attempt.judul_sebelumnya && <p className="mt-1 text-xs text-muted">Judul sebelumnya: {attempt.judul_sebelumnya}</p>}
      <dl className={`grid gap-4 ${compact ? 'grid-cols-2' : 'mt-4 grid-cols-2 @min-[900px]/riwayat:grid-cols-4'}`}>
        <Fact label="Pembimbing">{attempt.pembimbing ?? 'Belum ditetapkan'}</Fact>
        <Fact label="Reviewer"><span className="whitespace-pre-line">{reviewerFact(attempt)}</span></Fact>
        <Fact label="Bimbingan tervalidasi">{guidanceFact(attempt.bimbingan)}</Fact>
        <Fact label="Berkas"><ProposalDownload attempt={attempt} /></Fact>
      </dl>
    </div>
  );
}
