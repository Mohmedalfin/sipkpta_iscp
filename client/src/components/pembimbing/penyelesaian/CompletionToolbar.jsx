import { useId } from 'react';
import CustomSelect from '../../common/CustomSelect.jsx';
import RefreshButton from '../../common/RefreshButton.jsx';
import { IconSearch } from '../../common/Icons.jsx';
import { primaryClass, secondaryClass } from '../../common/WorkspaceUi.jsx';
export default function CompletionToolbar({ statuses, filters, periods, onFilter, onReset, onRefresh, refreshing, selectedCount, onBulk }) {
  const id = useId();
  const statusOptions = [{ value: '', label: 'Semua status' }, ...statuses.map(([value, { label }]) => ({ value, label }))];
  const periodOptions = [{ value: '', label: 'Semua periode' }, ...periods.map((period) => ({
    value: String(period.id), label: period.tahun_ajaran + ' ' + period.semester,
  }))];
  const filtered = Boolean(filters.search || filters.status || filters.periode_id);
  return (
    <div className="space-y-3 rounded-[18px] border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-md" role="search" key={filters.search}
          onSubmit={(event) => {
            event.preventDefault();
            onFilter({ search: new FormData(event.currentTarget).get('search').trim() });
          }}>
          <div className="relative min-w-0 flex-1">
            <label htmlFor={id} className="sr-only">Cari nama, NIM, atau nomor pengajuan</label>
            <IconSearch className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
            <input id={id} name="search" type="search" defaultValue={filters.search} maxLength={100}
              placeholder="Cari nama, NIM, atau nomor pengajuan"
              className="h-9 w-full rounded-xl border border-line bg-white pl-9 pr-2 text-xs text-ink focus-visible:outline-2 focus-visible:outline-brand" />
          </div>
          <button type="submit" className={secondaryClass}>Cari</button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          {filtered && <button type="button" className={secondaryClass} onClick={onReset}>Reset Filter</button>}
          {selectedCount > 0 && <button type="button" className={primaryClass} disabled={refreshing} onClick={onBulk}>
            ACC Terpilih ({selectedCount})
          </button>}
          <RefreshButton onRefresh={onRefresh} refreshing={refreshing} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:flex">
        <div className="min-w-0 sm:w-52">
          <label htmlFor={id + '-period'} className="sr-only">Periode akademik</label>
          <CustomSelect id={id + '-period'} value={filters.periode_id} options={periodOptions}
            onChange={(periode_id) => onFilter({ periode_id })} placeholder="Semua periode" />
        </div>
        <div className="min-w-0 sm:w-64">
          <label htmlFor={id + '-status'} className="sr-only">Status kesiapan</label>
          <CustomSelect id={id + '-status'} value={filters.status} options={statusOptions}
            onChange={(status) => onFilter({ status })} placeholder="Semua status" />
        </div>
      </div>
    </div>
  );
}
