import RefreshButton from '../../common/RefreshButton.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';
import { IconClose, IconSearch, IconSpinner } from '../../common/Icons.jsx';
import AssignmentDraftActions from '../../common/AssignmentDraftActions.jsx';
import {
  DECISION_STATUS_OPTIONS, FILE_STATUS_OPTIONS, SORT_OPTIONS, TOPIC_OPTIONS,
} from '../../../utils/kaprodiPerpanjangan.js';

function FilterSelect({ label, value, options, onChange }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-bold text-muted uppercase tracking-wider">{label}</label>
      <CustomSelect value={value} options={options} onChange={onChange} placeholder={options[0]?.label ?? label} searchable={false} />
    </div>
  );
}

/** Toolbar antrean perpanjangan Kaprodi: pencarian, aksi ACC massal, dan filter. */
export default function ExtensionToolbar({
  search, onSearchChange, filters, onFilterChange, onReset, hasActiveFilter,
  periods, period, onPeriodChange,
  loading, refreshing, onRefresh,
  selectedCount, selectingReady, onSelectReady, onOpenApprove,
}) {
  const periodOptions = [{ value: '', label: 'Semua Periode' }, ...periods.map((row) => ({
    value: String(row.id), label: `${row.tahun_ajaran} (${row.semester})`,
  }))];
  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm p-4 sm:p-5 shadow-none space-y-3.5 relative z-20">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <label htmlFor="kaprodi-perpanjangan-search" className="sr-only">
            Cari berdasarkan NIM, nama mahasiswa, atau judul topik
          </label>
          {loading
            ? <IconSpinner className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-brand pointer-events-none animate-spin" />
            : <IconSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted pointer-events-none" />}
          <input id="kaprodi-perpanjangan-search" type="text" value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Cari berdasarkan NIM, Nama, atau Judul Topik…"
            className="w-full rounded-xl border border-slate-900/[0.12] bg-white/80 pl-10 pr-9 py-2 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 transition-colors" />
          {search && (
            <button type="button" onClick={() => onSearchChange('')} title="Hapus pencarian" aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 size-5 rounded flex items-center justify-center text-muted hover:text-ink transition-colors cursor-pointer">
              <IconClose className="size-3" />
            </button>
          )}
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 min-h-[36px]">
          <AssignmentDraftActions label="ACC" selectLabel="Pilih yang Siap ACC" publishLabel="ACC Terpilih"
            selectedCount={selectedCount} selectingReady={selectingReady} loading={loading}
            onSelectReady={onSelectReady} onOpenPublish={onOpenApprove} />
          {hasActiveFilter && (
            <button type="button" onClick={onReset} title="Reset semua filter"
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50/70 transition-colors cursor-pointer">
              <IconClose className="size-3" />
              <span>Reset Filter</span>
            </button>
          )}
          <RefreshButton onRefresh={onRefresh} refreshing={refreshing} disabled={loading} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1 border-t border-slate-900/[0.05]">
        <FilterSelect label="Periode" value={period} options={periodOptions} onChange={onPeriodChange} />
        <FilterSelect label="Status Keputusan" value={filters.status} options={DECISION_STATUS_OPTIONS}
          onChange={(status) => onFilterChange({ status })} />
        <FilterSelect label="Jalur" value={filters.topic} options={TOPIC_OPTIONS}
          onChange={(topic) => onFilterChange({ topic })} />
        <FilterSelect label="Status Berkas" value={filters.fileStatus} options={FILE_STATUS_OPTIONS}
          onChange={(fileStatus) => onFilterChange({ fileStatus })} />
        <FilterSelect label="Urutan" value={filters.sort} options={SORT_OPTIONS}
          onChange={(sort) => onFilterChange({ sort })} />
      </div>
    </div>
  );
}
