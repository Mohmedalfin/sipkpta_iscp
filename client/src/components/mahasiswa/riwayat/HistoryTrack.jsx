import { useEffect, useRef } from 'react';
import { periodTitle } from '../../../utils/academicPeriod.js';
import { HISTORY_STATUS, HISTORY_TYPE_LABELS, attemptSummary, emptyStageNote,
  historyPeriodLabel } from '../../../utils/riwayatAkademik.js';
import { STUDENT_STAGES, STUDENT_STAGE_NAMES } from '../../../utils/studentDashboard.js';
import HistoryDetail, { HistoryStatusBadge } from './HistoryDetail.jsx';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

function TrackBlock({ attempt, selected, onSelect }) {
  const status = HISTORY_STATUS[attempt.status];
  return (
    <button type="button" onClick={() => onSelect(attempt.id)} aria-pressed={selected}
      className={`w-full rounded-lg border-2 px-3 py-2.5 text-left ${status.block} ${focusRing} ${selected ? 'border-brand' : 'border-transparent hover:border-line'}`}>
      <span className={`block text-xs font-semibold ${status.text}`}>{HISTORY_TYPE_LABELS[attempt.jenis]} · {status.label}</span>
      <span className="block text-xs text-muted">{attemptSummary(attempt)}</span>
    </button>
  );
}

/** Lintasan lebar: baris per tahap, kolom per semester; semester terbaru terlihat lebih dulu. */
function TrackGrid({ periods, attempts, selectedId, onSelect }) {
  const scroller = useRef(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [periods.length]);
  const columns = { gridTemplateColumns: `11rem repeat(${periods.length}, minmax(11rem, 1fr))` };
  return (
    <div ref={scroller} className="hidden overflow-x-auto pb-1 @min-[720px]/riwayat:block">
      <div className="min-w-max">
        <div className="grid" style={columns}>
          <span />
          {periods.map((period) => (
            <p key={period.id} className={`px-4 pb-2.5 text-xs ${period.is_berjalan ? 'font-semibold text-ink' : 'text-muted'}`}>
              {periodTitle(period)}{period.is_berjalan && ' · berjalan'}
            </p>
          ))}
        </div>
        {STUDENT_STAGES.map((stage) => {
          const stageAttempts = attempts.filter((item) => item.tahap === stage);
          return (
            <div key={stage} className="grid min-h-17 border-t border-line" style={columns}>
              <div className="self-center">
                <h3 className="text-sm font-bold text-ink">{stage}</h3>
                <p className="text-xs text-muted">{STUDENT_STAGE_NAMES[stage]}</p>
              </div>
              {stageAttempts.length === 0
                ? <p className="col-[2/-1] self-center border-l border-line px-4 text-xs text-muted">{emptyStageNote(stage, attempts)}</p>
                : periods.map((period) => (
                  <div key={period.id} className="flex flex-col justify-center gap-2 border-l border-line p-2">
                    {stageAttempts.filter((item) => item.periode_id === period.id).map((attempt) =>
                      <TrackBlock key={attempt.id} attempt={attempt} selected={attempt.id === selectedId} onSelect={onSelect} />)}
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Lintasan layar sempit: daftar pengajuan terbaru di atas, rinciannya dibuka di tempat. */
function TrackList({ periods, attempts, expandedId, onToggle }) {
  return (
    <ul className="divide-y divide-line @min-[720px]/riwayat:hidden">
      {attempts.map((attempt) => {
        const open = attempt.id === expandedId;
        return (
          <li key={attempt.id} className="py-3 first:pt-0 last:pb-0">
            <p className="text-xs text-muted">{historyPeriodLabel(periods, attempt.periode_id)}</p>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">{attempt.tahap} · {HISTORY_TYPE_LABELS[attempt.jenis]}</h3>
              <HistoryStatusBadge attempt={attempt} />
            </div>
            <p className="mt-1 text-xs text-secondary">{attempt.judul ?? 'Judul belum tersedia'}</p>
            <button type="button" onClick={() => onToggle(open ? null : attempt.id)} aria-expanded={open}
              className={`mt-1 min-h-6 rounded text-xs font-semibold text-brand-pressed ${focusRing}`}>
              {open ? 'Tutup −' : 'Rincian +'}
            </button>
            {open && <div className="mt-2"><HistoryDetail attempt={attempt} periods={periods} compact /></div>}
          </li>
        );
      })}
    </ul>
  );
}

export default function HistoryTrack({ periods, attempts, selectedId, expandedId, onSelect, onToggle }) {
  const selected = attempts.find((item) => item.id === selectedId);
  return (
    <section aria-labelledby="history-track" className="rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4">
        <h2 id="history-track" className="text-sm font-semibold text-ink">Lintasan tahap</h2>
        <p className="hidden text-xs text-muted @min-[720px]/riwayat:block">Pilih blok untuk melihat rinciannya</p>
      </div>
      <TrackGrid periods={periods} attempts={attempts} selectedId={selectedId} onSelect={onSelect} />
      {selected && <div className="mt-2 hidden @min-[720px]/riwayat:block">
        <HistoryDetail key={selected.id} attempt={selected} periods={periods} />
      </div>}
      <TrackList periods={periods} attempts={attempts} expandedId={expandedId} onToggle={onToggle} />
    </section>
  );
}
