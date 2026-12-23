import { useState } from 'react';
import { filterHistoryEvents, formatHistoryDate, historyActor,
  historyEventText } from '../../../utils/riwayatAkademik.js';
import { STUDENT_STAGES } from '../../../utils/studentDashboard.js';

const PAGE_SIZE = 6;
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const rowGrid = '@min-[720px]/riwayat:grid @min-[720px]/riwayat:grid-cols-[7.5rem_4rem_minmax(0,1fr)_12rem] @min-[720px]/riwayat:gap-4';

function StageFilter({ value, onChange }) {
  return (
    <div role="group" aria-label="Filter tahap" className="flex items-end gap-4">
      {[null, ...STUDENT_STAGES].map((stage) => {
        const active = value === stage;
        return (
          <button key={stage ?? 'all'} type="button" onClick={() => onChange(stage)} aria-pressed={active}
            className={`min-h-7 border-b-2 text-sm ${focusRing} ${active ? 'border-brand font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
            {stage ?? 'Semua'}
          </button>
        );
      })}
    </div>
  );
}

function GuidanceSwitch({ checked, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`inline-flex min-h-7 items-center gap-2 rounded text-xs text-secondary ${focusRing}`}>
      <span aria-hidden="true" className={`h-4 w-7 rounded-full p-0.5 transition-colors ${checked ? 'bg-brand' : 'bg-slate-300'}`}>
        <span className={`block size-3 rounded-full bg-white transition-transform ${checked ? 'translate-x-3' : ''}`} />
      </span>
      Sertakan bimbingan
    </button>
  );
}

export default function HistoryEventLog({ events }) {
  const [filter, setFilter] = useState({ stage: null, withGuidance: false });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const rows = filterHistoryEvents(events, filter);
  const update = (change) => {
    setFilter((current) => ({ ...current, ...change }));
    setLimit(PAGE_SIZE);
  };

  return (
    <section aria-labelledby="history-log" className="rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <h2 id="history-log" className="text-sm font-semibold text-ink">Catatan kejadian</h2>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <GuidanceSwitch checked={filter.withGuidance} onChange={(withGuidance) => update({ withGuidance })} />
          <StageFilter value={filter.stage} onChange={(stage) => update({ stage })} />
        </div>
      </div>
      <div aria-hidden="true" className={`hidden border-b border-line pb-2 text-xs text-muted ${rowGrid}`}>
        <span>Tanggal</span><span>Tahap</span><span>Kejadian</span><span>Oleh</span>
      </div>
      {rows.length === 0 ? <p className="py-4 text-sm text-secondary">Belum ada kejadian untuk pilihan ini.</p> : (
        <ul className="divide-y divide-line">
          {rows.slice(0, limit).map((event) => (
            <li key={event.id} className={`flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-3 text-sm ${rowGrid}`}>
              <time dateTime={event.waktu} className="tabular-nums text-secondary">{formatHistoryDate(event.waktu)}</time>
              <span className="font-semibold text-ink">{event.tahap}</span>
              <span className="w-full text-ink wrap-anywhere">{historyEventText(event)}</span>
              <span className="text-muted">{historyActor(event.oleh)}</span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > limit && <button type="button" onClick={() => setLimit(limit + 10)}
        className={`mt-2 min-h-6 rounded text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
        Tampilkan kejadian sebelumnya
      </button>}
    </section>
  );
}
