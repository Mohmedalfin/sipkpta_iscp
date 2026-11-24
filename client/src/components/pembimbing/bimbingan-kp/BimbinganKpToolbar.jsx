import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import RefreshButton from '../../common/RefreshButton.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';
import {
  IconCheckCircle,
  IconClose,
  IconSearch,
} from '../../common/Icons.jsx';
import { BIMBINGAN_JENIS, BIMBINGAN_STATUS } from '../../../services/bimbinganPembimbing.js';

const STATUS_OPTIONS = [
  { value: BIMBINGAN_STATUS.ALL, label: 'Semua Status Bimbingan' },
  { value: BIMBINGAN_STATUS.MENUNGGU, label: 'Menunggu Validasi' },
  { value: BIMBINGAN_STATUS.VALID, label: 'Tervalidasi' },
  { value: BIMBINGAN_STATUS.REVISI, label: 'Perlu Perbaikan' },
  { value: BIMBINGAN_STATUS.DITOLAK, label: 'Ditolak' },
];

const JENIS_OPTIONS = [
  { value: BIMBINGAN_JENIS.ALL, label: 'Semua Jenis Bimbingan' },
  { value: BIMBINGAN_JENIS.OFFLINE, label: 'Tatap Muka (Offline)' },
  { value: BIMBINGAN_JENIS.ONLINE, label: 'Daring (Online)' },
];

/**
 * Toolbar Pencarian & Filter Antrean Bimbingan Dosen Pembimbing
 *
 * @param {object} props
 * @param {string} props.search - Kata kunci pencarian
 * @param {Function} props.onSearchChange - Handler perubahan pencarian
 * @param {string} props.statusFilter - Filter status
 * @param {Function} props.onStatusFilterChange - Handler ganti status
 * @param {string} props.jenisFilter - Filter jenis
 * @param {Function} props.onJenisFilterChange - Handler ganti jenis
 * @param {Function} props.onRefresh - Handler refresh
 * @param {boolean} [props.refreshing] - State background refresh
 * @param {Function} props.onReset - Handler reset filter
 * @param {boolean} [props.hasActiveFilter] - Penanda filter aktif
 * @param {number} [props.selectedCount] - Jumlah baris terpilih untuk aksi massal
 * @param {Function} [props.onOpenBulk] - Handler klik aksi massal
 */
export default function BimbinganKpToolbar({
  search = '',
  onSearchChange,
  statusFilter = '',
  onStatusFilterChange,
  jenisFilter = '',
  onJenisFilterChange,
  onRefresh,
  refreshing = false,
  onReset,
  hasActiveFilter = false,
  selectedCount = 0,
  onOpenBulk,
}) {
  const stage = useAcademicStage();
  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm p-3.5 sm:p-5 shadow-none space-y-3 sm:space-y-3.5 relative z-20">
      {/* ================= BARIS 1: PENCARIAN & AKSI UTAMA ================= */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
        {/* Input Pencarian */}
        <div className="flex items-center gap-2 flex-1 sm:max-w-md">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="bimbingan-supervisor-search" className="sr-only">
              Cari nama mahasiswa, NIM, atau judul {stage}
            </label>
            <IconSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted pointer-events-none" />
            <input
              id="bimbingan-supervisor-search"
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Cari nama mahasiswa, NIM, atau judul ${stage}…`}
              className="w-full h-9 rounded-xl border border-slate-900/[0.12] bg-white pl-9.5 pr-8 py-2 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden focus:ring-1 focus:ring-brand shadow-2xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 size-5 rounded flex items-center justify-center text-muted hover:text-ink cursor-pointer"
                title="Hapus pencarian"
              >
                <IconClose className="size-3.5" />
              </button>
            )}
          </div>

          {/* Tombol Refresh Khusus Mobile */}
          <div className="sm:hidden shrink-0">
            <RefreshButton
              onRefresh={onRefresh}
              refreshing={refreshing}
              title="Segarkan daftar bimbingan"
            />
          </div>
        </div>

        {/* Sisi Kanan Desktop: Reset Filter, Tombol Aksi Massal & Tombol Refresh */}
        <div className="flex items-center gap-2 shrink-0">
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onReset}
              className="hidden sm:inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50/70 transition-colors cursor-pointer"
              title="Reset semua filter dan pencarian"
            >
              <IconClose className="size-3" />
              <span>Reset Filter</span>
            </button>
          )}

          {selectedCount > 0 && onOpenBulk && (
            <button
              type="button"
              onClick={onOpenBulk}
              className="inline-flex items-center gap-1.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white px-3.5 py-2 text-xs font-bold shadow-xs transition-colors cursor-pointer"
              title="Validasi seluruh sesi yang dipilih"
            >
              <IconCheckCircle className="size-4 shrink-0" />
              <span>Validasi Terpilih ({selectedCount})</span>
            </button>
          )}

          <div className="hidden sm:block">
            <RefreshButton
              onRefresh={onRefresh}
              refreshing={refreshing}
              title="Segarkan data bimbingan mahasiswa"
            />
          </div>
        </div>
      </div>

      {/* ================= BARIS 2: DROPDOWN FILTER & KETERANGAN ================= */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-900/[0.06]">
        {/* Kontainer Dropdown Filter */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <div className="w-full sm:w-52">
            <CustomSelect
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={onStatusFilterChange}
              placeholder="Status Bimbingan"
            />
          </div>

          <div className="w-full sm:w-48">
            <CustomSelect
              options={JENIS_OPTIONS}
              value={jenisFilter}
              onChange={onJenisFilterChange}
              placeholder="Jenis Pelaksanaan"
            />
          </div>
        </div>

        {/* Keterangan & Reset Filter Khusus Mobile */}
        <div className="flex items-center justify-between sm:justify-end gap-2 text-xs text-muted">
          {hasActiveFilter && (
            <div className="sm:hidden">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100/80 transition-colors cursor-pointer shadow-2xs"
                title="Reset semua filter"
              >
                <IconClose className="size-2.5 text-rose-600" />
                <span>Reset Filter</span>
              </button>
            </div>
          )}

          <span className="truncate">
            Menampilkan antrean & riwayat bimbingan mahasiswa aktif
          </span>
        </div>
      </div>
    </div>
  );
}
