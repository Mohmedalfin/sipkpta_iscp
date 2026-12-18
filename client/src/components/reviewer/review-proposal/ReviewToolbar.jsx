import RefreshButton from '../../common/RefreshButton.jsx';
import {
  IconArrowDownTray,
  IconClose,
  IconSearch,
  IconSpinner,
} from '../../common/Icons.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';

const STATUS_REVIEW_OPTIONS = [
  { value: '', label: 'Semua Status Review' },
  { value: 'BELUM_DIREVIEW', label: 'Belum Direview' },
  { value: 'LAYAK', label: 'Sudah Layak' },
  { value: 'TIDAK_LAYAK', label: 'Perlu Perbaikan (Tidak Layak)' },
];

/**
 * Toolbar pencarian dan filter review proposal.
 *
 * @param {object} props
 * @param {string} props.search - Teks pencarian
 * @param {Function} props.onSearchChange - Handler perubahan pencarian
 * @param {string} props.statusReview - Filter status review aktif
 * @param {Function} props.onStatusReviewChange - Handler perubahan filter status review
 * @param {Function} props.onRefresh - Handler refresh data antrean
 * @param {Function} props.onReset - Handler reset seluruh filter
 * @param {boolean} [props.loading] - State loading data
 * @param {boolean} [props.busy] - State sedang memproses unduhan/aksi batch
 * @param {number} [props.selectedCount=0] - Jumlah proposal terpilih
 * @param {boolean} [props.canBulk=false] - Kelayakan untuk aksi massal Layak Semua
 * @param {Function} props.onDownload - Handler unduh ZIP proposal pilihan atau semua penugasan
 * @param {Function} props.onOpenBulkReview - Handler pembuka konfirmasi Layak Semua
 */
export default function ReviewToolbar({
  search = '',
  onSearchChange,
  statusReview = '',
  onStatusReviewChange,
  onRefresh,
  refreshing = false,
  onReset,
  loading = false,
  busy = false,
  selectingReady = false,
  onSelectReady,
  selectedCount = 0,
  canBulk = false,
  canDownloadAll = false,
  onDownload,
  onOpenBulkReview,
}) {
  const hasActiveFilter = Boolean(search.trim() || statusReview);

  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm p-4 sm:p-5 shadow-none space-y-3.5 relative z-20">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Kolom Kiri: Search Input */}
        <div className="relative flex-1 sm:max-w-md">
          <label htmlFor="reviewer-kp-search" className="sr-only">
            Cari berdasarkan NIM, Nama Mahasiswa, atau Judul Proposal
          </label>
          {loading ? (
            <IconSpinner className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-brand pointer-events-none animate-spin" />
          ) : (
            <IconSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted pointer-events-none" />
          )}
          <input
            id="reviewer-kp-search"
            type="text"
            value={search}
            maxLength={100}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari berdasarkan NIM, Nama, atau Judul Proposal…"
            className="w-full rounded-xl border border-slate-900/[0.12] bg-white/80 pl-10 pr-9 py-2 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 size-5 rounded flex items-center justify-center text-muted hover:text-ink transition-colors cursor-pointer"
              title="Hapus pencarian"
              aria-label="Hapus pencarian"
            >
              <IconClose className="size-3" />
            </button>
          )}
        </div>

        {/* Kolom Kanan: Aksi Batch, Reset Filter & Refresh */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0 min-h-[36px]">
          <button type="button" onClick={onSelectReady} disabled={busy || loading || selectingReady}
            className="rounded-xl border border-line bg-emerald-500 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-600 disabled:opacity-50">
            {selectingReady ? 'Memuat draf...' : 'Pilih Draf'}
          </button>
          <button type="button" onClick={onOpenBulkReview} disabled={busy || selectingReady || !canBulk}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
            title={canBulk ? 'Nyatakan proposal pilihan sebagai Layak' : 'Pilih 1-50 proposal yang belum direview'}>
            Layak Terpilih ({selectedCount})
          </button>
          <button type="button" onClick={onDownload}
            disabled={busy || selectingReady || loading || (selectedCount === 0 && !canDownloadAll) || selectedCount > 50}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white/80 hover:bg-white px-3 py-2 text-xs font-semibold text-secondary hover:text-ink transition-colors disabled:opacity-50"
            title={selectedCount ? 'Unduh proposal pilihan dalam satu ZIP' : 'Unduh semua proposal penugasan aktif dalam satu ZIP'}>
            {busy ? <IconSpinner className="size-3.5 animate-spin text-brand" /> : <IconArrowDownTray className="size-3.5" />}
            <span>{selectedCount ? `Unduh PDF Terpilih (${selectedCount})` : 'Unduh Semua PDF'}</span>
          </button>

          {/* Tombol Reset Filter */}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50/70 transition-colors cursor-pointer"
              title="Reset semua filter"
            >
              <IconClose className="size-3" />
              <span>Reset Filter</span>
            </button>
          )}

          {/* Tombol Segarkan Data */}
          <RefreshButton onRefresh={onRefresh} refreshing={refreshing} disabled={loading || busy} />
        </div>
      </div>

      {/* Baris Filter Dropdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3 pt-1 border-t border-slate-900/[0.05]">
        <div>
          <label className="mb-1 block text-[11px] font-bold text-muted uppercase tracking-wider">
            Status Review
          </label>
          <CustomSelect
            value={statusReview}
            options={STATUS_REVIEW_OPTIONS}
            onChange={onStatusReviewChange}
            placeholder="Semua Status Review"
          />
        </div>
      </div>
    </div>
  );
}
