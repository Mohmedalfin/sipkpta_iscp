import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import RefreshButton from '../../common/RefreshButton.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';
import AssignmentDraftActions from '../../common/AssignmentDraftActions.jsx';
import { IconClose } from '../../common/Icons.jsx';
import BimbinganSearchField from './BimbinganSearchField.jsx';
import { guidanceButtonClass } from './BimbinganNavigation.jsx';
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
 * @param {boolean} [props.loading] - Data atau filter sedang dimuat
 * @param {boolean} [props.selectingReady] - Pilihan siap validasi sedang dimuat
 * @param {Function} props.onSelectReady - Handler memilih sesi siap validasi
 * @param {Function} [props.onOpenBulk] - Handler klik aksi massal
 */
export default function BimbinganToolbar({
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
  loading = false,
  selectingReady = false,
  onSelectReady,
  onOpenBulk,
  applicationFilter,
}) {
  const stage = useAcademicStage();
  return (
    <div className="space-y-3 rounded-[18px] border border-line bg-white p-3.5 sm:p-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 sm:max-w-md">
          <BimbinganSearchField value={search} onChange={onSearchChange}
            placeholder={`Cari nama, NIM, atau judul ${stage}…`} />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {hasActiveFilter && (
            <button type="button" onClick={onReset} className={guidanceButtonClass}
              title="Reset pencarian dan filter sesi">
              <IconClose className="size-3.5" />
              Reset Filter
            </button>
          )}

          <div className="flex shrink-0 items-center gap-2">
            <AssignmentDraftActions
              selectedCount={selectedCount}
              selectingReady={selectingReady}
              loading={loading}
              onSelectReady={onSelectReady}
              onOpenPublish={onOpenBulk}
              publishLabel="Validasi Terpilih"
              selectingLabel="Memuat sesi…"
            />
          </div>

          <RefreshButton onRefresh={onRefresh} refreshing={refreshing} title="Segarkan data bimbingan mahasiswa" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:flex sm:flex-wrap">
        <div className="min-w-0 sm:w-52">
          <label htmlFor="bimbingan-status-filter" className="sr-only">Status bimbingan</label>
          <CustomSelect id="bimbingan-status-filter" options={STATUS_OPTIONS} value={statusFilter}
            onChange={onStatusFilterChange} placeholder="Status bimbingan" />
        </div>
        <div className="min-w-0 sm:w-48">
          <label htmlFor="bimbingan-type-filter" className="sr-only">Jenis pelaksanaan</label>
          <CustomSelect id="bimbingan-type-filter" options={JENIS_OPTIONS} value={jenisFilter}
            onChange={onJenisFilterChange} placeholder="Jenis pelaksanaan" />
        </div>
        {applicationFilter}
      </div>
    </div>
  );
}
