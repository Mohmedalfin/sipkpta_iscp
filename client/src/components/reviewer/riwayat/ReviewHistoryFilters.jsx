import CustomSelect from '../../common/CustomSelect.jsx';
import { IconClose, IconSearch } from '../../common/Icons.jsx';
import { periodTitle } from '../../../utils/academicPeriod.js';

const STAGES = [['', 'Semua'], ['KP', 'KP'], ['ISCP', 'ISCP'], ['TA', 'TA']];
const RESULT_OPTIONS = [
  { value: '', label: 'Semua hasil' },
  { value: 'LAYAK', label: 'Layak' },
  { value: 'TIDAK_LAYAK', label: 'Perlu revisi' },
];

export default function ReviewHistoryFilters({ filters, periods, search, onSearchChange, onChange }) {
  const periodOptions = [{ value: '', label: 'Semua semester' },
    ...periods.map((period) => ({ value: String(period.id), label: periodTitle(period) }))];
  return (
    <div className="flex flex-col gap-3 border-b border-line p-4 @4xl/riwayat:flex-row @4xl/riwayat:items-center @4xl/riwayat:justify-between">
      <div role="group" aria-label="Tahap" className="flex w-fit gap-1 rounded-lg bg-subtle p-1">
        {STAGES.map(([value, label]) => (
          <button key={label} type="button" aria-pressed={filters.tahap === value}
            onClick={() => onChange({ tahap: value })}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-brand ${
              filters.tahap === value ? 'bg-white text-ink shadow-xs' : 'text-secondary hover:text-ink'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 @xl/riwayat:flex-row @xl/riwayat:items-center">
        <div className="relative @xl/riwayat:w-60">
          <label htmlFor="riwayat-review-search" className="sr-only">Cari nama, NIM, atau judul</label>
          <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input id="riwayat-review-search" type="text" value={search} maxLength={100}
            onChange={(event) => onSearchChange(event.target.value)} placeholder="Cari nama, NIM, atau judul"
            className="w-full rounded-xl border border-slate-900/[0.12] bg-white/80 py-2 pr-9 pl-10 text-xs text-ink placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none" />
          {search && (
            <button type="button" onClick={() => onSearchChange('')} aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2.5 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-muted hover:text-ink">
              <IconClose className="size-3" />
            </button>
          )}
        </div>
        <CustomSelect className="@xl/riwayat:w-56" value={filters.periode} options={periodOptions}
          placeholder="Semua semester" onChange={(periode) => onChange({ periode })} />
        <CustomSelect className="@xl/riwayat:w-40" value={filters.hasil} options={RESULT_OPTIONS}
          placeholder="Semua hasil" onChange={(hasil) => onChange({ hasil })} />
      </div>
    </div>
  );
}
