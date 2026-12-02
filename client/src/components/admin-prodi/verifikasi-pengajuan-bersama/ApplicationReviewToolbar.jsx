import RefreshButton from '../../common/RefreshButton.jsx';
import {
  IconClose,
  IconSearch,
  IconSpinner,
} from '../../common/Icons.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';

const STATUS_PENGAJUAN_OPTIONS = [
  { value: '', label: 'Semua Status Pengajuan' },
  { value: 'DIAJUKAN', label: 'Menunggu Pemeriksaan' },
  { value: 'ACC', label: 'Disetujui (ACC)' },
  { value: 'TIDAK_ACC', label: 'Ditolak (TIDAK_ACC)' },
];

const STATUS_KATEGORI_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'BELUM_DIPERIKSA', label: 'Belum Diperiksa' },
  { value: 'BELUM_OK', label: 'Perlu Revisi (BELUM OK)' },
  { value: 'OK_LENGKAP', label: 'OK Lengkap' },
];

const JALUR_OPTIONS = [
  { value: '', label: 'Semua Jalur Topik' },
  { value: 'LANJUT', label: 'Jalur LANJUT' },
  { value: 'BARU', label: 'Jalur BARU' },
];

/**
 * Toolbar Pencarian & Filter Pemeriksaan Pengajuan ISCP Admin Prodi
 * 
 * @param {object} props
 * @param {string} props.search - Nilai teks pencarian
 * @param {Function} props.onSearchChange - Handler perubahan pencarian
 * @param {string} props.statusPengajuan - Nilai filter status pengajuan
 * @param {Function} props.onStatusPengajuanChange - Handler perubahan status pengajuan
 * @param {string} props.statusBerkas - Nilai filter status berkas
 * @param {Function} props.onStatusBerkasChange - Handler perubahan status berkas
 * @param {string} props.statusNilai - Nilai filter status nilai
 * @param {Function} props.onStatusNilaiChange - Handler perubahan status nilai
 * @param {string} props.jalur - Nilai filter jalur (LANJUT vs BARU)
 * @param {Function} props.onJalurChange - Handler perubahan filter jalur
 * @param {number|string} props.periode - Nilai filter periode akademik
 * @param {Function} props.onPeriodeChange - Handler perubahan filter periode
 * @param {Array} props.periodeOptions - Daftar opsi periode akademik
 * @param {Function} props.onRefresh - Handler tombol refresh
 * @param {Function} props.onReset - Handler reset filter
 * @param {boolean} [props.refreshing] - State loading refresh
 * @param {boolean} [props.loading] - State loading data
 */
export default function ApplicationReviewToolbar({
  stage,
  prerequisiteStage,
  search = '',
  onSearchChange,
  statusPengajuan = '',
  statusBerkas = '',
  statusNilai = '',
  jalur = '',
  periode = '',
  onStatusPengajuanChange,
  onStatusBerkasChange,
  onStatusNilaiChange,
  onJalurChange,
  onPeriodeChange,
  periodeOptions = [],
  onRefresh,
  refreshing = false,
  onReset,
  loading = false,
}) {
  const hasActiveFilter = Boolean(
    search.trim() || statusPengajuan || statusBerkas || statusNilai || jalur || periode
  );

  const safePeriodOptions = Array.isArray(periodeOptions)
    ? periodeOptions
    : Array.isArray(periodeOptions?.data)
    ? periodeOptions.data
    : Array.isArray(periodeOptions?.items)
    ? periodeOptions.items
    : [];

  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm p-4 sm:p-5 shadow-none space-y-3.5 relative z-20">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Kolom Kiri: Search Input */}
        <div className="relative flex-1 sm:max-w-md">
          <label htmlFor="admin-application-search" className="sr-only">
            Cari mahasiswa berdasarkan NIM atau nama
          </label>
          {loading ? (
            <IconSpinner className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-brand pointer-events-none animate-spin" />
          ) : (
            <IconSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted pointer-events-none" />
          )}
          <input
            id="admin-application-search"
            maxLength={100}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari berdasarkan NIM atau Nama Mahasiswa…"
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

        {/* Kolom Kanan: Reset Filter & Tombol Refresh */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 min-h-[36px]">
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50/70 transition-colors cursor-pointer"
              title="Reset semua filter"
            >
              <IconClose className="size-3.5" />
              <span>Reset Filter</span>
            </button>
          )}

          <RefreshButton
            onClick={onRefresh}
            loading={refreshing}
            disabled={loading}
            title={`Segarkan antrean pengajuan ${stage}`}
          />
        </div>
      </div>

      {/* Baris Filter Dropdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-900/[0.06]">
        {/* Filter 1: Status Pengajuan */}
        <div>
          <label className="block text-[10px] font-semibold text-secondary uppercase tracking-wider mb-1">
            Status Pengajuan
          </label>
          <CustomSelect
            value={statusPengajuan}
            onChange={onStatusPengajuanChange}
            options={STATUS_PENGAJUAN_OPTIONS}
            placeholder="Semua Status"
          />
        </div>

        {/* Filter 2: Jalur Topik */}
        <div>
          <label className="block text-[10px] font-semibold text-secondary uppercase tracking-wider mb-1">
            Jalur Topik
          </label>
          <CustomSelect
            value={jalur}
            onChange={onJalurChange}
            options={JALUR_OPTIONS.map((option) => option.value === 'LANJUT'
              ? { ...option, label: `Jalur LANJUT (Dari ${prerequisiteStage})` }
              : option)}
            placeholder="Semua Jalur"
          />
        </div>

        {/* Filter 3: Status Berkas */}
        <div>
          <label className="block text-[10px] font-semibold text-secondary uppercase tracking-wider mb-1">
            Pemeriksaan Berkas
          </label>
          <CustomSelect
            value={statusBerkas}
            onChange={onStatusBerkasChange}
            options={STATUS_KATEGORI_OPTIONS}
            placeholder="Semua Status"
          />
        </div>

        {/* Filter 4: Status Nilai */}
        <div>
          <label className="block text-[10px] font-semibold text-secondary uppercase tracking-wider mb-1">
            Pemeriksaan Nilai
          </label>
          <CustomSelect
            value={statusNilai}
            onChange={onStatusNilaiChange}
            options={STATUS_KATEGORI_OPTIONS}
            placeholder="Semua Status"
          />
        </div>

        {/* Filter 5: Periode Akademik */}
        <div>
          <label className="block text-[10px] font-semibold text-secondary uppercase tracking-wider mb-1">
            Periode Akademik
          </label>
          <CustomSelect
            value={periode}
            onChange={onPeriodeChange}
            options={[
              { value: '', label: 'Semua Periode' },
              ...safePeriodOptions.map((p) => ({
                value: String(p.id),
                label: `${p.tahun_ajaran} ${p.semester}`,
              })),
            ]}
            placeholder="Semua Periode"
          />
        </div>
      </div>
    </div>
  );
}
