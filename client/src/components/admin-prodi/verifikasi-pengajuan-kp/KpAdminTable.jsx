import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import {
  IconBriefcase,
  IconCheckCircle,
  IconClipboardCheck,
  IconCalendarClock,
  IconExclamationTriangle,
} from '../../common/Icons.jsx';
import AdminPagination from '../shared/AdminPagination.jsx';
import ApprovalCheckbox from '../verifikasi-pengajuan-bersama/ApprovalCheckbox.jsx';
import { prefetchOnIntent } from '../../../utils/detailQuery.js';

/**
 * Format tanggal Indonesia ringkas
 */
function formatShortDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return '-';
  }
}

/**
 * Komponen Badge Kategori Berkas dan Nilai
 */
function CategoryBadge({ status }) {
  if (status === 'OK_LENGKAP') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
        <IconCheckCircle className="size-3 text-emerald-600" />
        OK Lengkap
      </span>
    );
  }
  if (status === 'BELUM_OK') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
        <IconExclamationTriangle className="size-3 text-amber-600" />
        Perlu Revisi
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-secondary">
      <IconCalendarClock className="size-3 text-muted" />
      Belum Diperiksa
    </span>
  );
}

/**
 * Komponen Badge Status Pengajuan Utama
 */
function StatusPengajuanBadge({ status }) {
  if (status === 'ACC') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
        <IconCheckCircle className="size-3.5 text-emerald-700" />
        Disetujui (ACC)
      </span>
    );
  }
  if (status === 'TIDAK_ACC') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-100 px-2 py-0.5 text-xs font-bold text-danger">
        Ditolak Administratif
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-brand">
      <span className="size-1.5 animate-pulse rounded-full bg-brand" />
      Menunggu Pemeriksaan
    </span>
  );
}

/**
 * Baris Skeleton saat data sedang dimuat
 */
/**
 * Tabel Daftar Antrean Pengajuan KP Admin Prodi
 * 
 * @param {object} props
 * @param {Array} props.items - Daftar pengajuan dari API
 * @param {object} props.pagination - Data pagination { page, limit, total, total_pages }
 * @param {Function} props.onPageChange - Handler ganti halaman
 * @param {Function} props.onOpenDetail - Handler saat tombol 'Periksa' diklik
 * @param {Function} [props.onPrefetch] - Memuat detail lebih awal saat tombol 'Periksa' ditunjuk
 * @param {boolean} [props.loading] - State loading
 */
export default function KpAdminTable({
  items = [],
  pagination = { page: 1, limit: 20, total: 0, total_pages: 1 },
  onPageChange,
  onOpenDetail,
  onPrefetch,
  loading = false,
  error = '',
  onRetry,
  hasActiveFilter = false,
  onResetFilter,
  selection,
}) {
  const { eligibleIds = [], selectedIds = [], busy, toggle, togglePage } = selection ?? {};
  const allSelected = eligibleIds.length > 0 && selectedIds.length === eligibleIds.length;
  const columns = 9;
  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm overflow-hidden shadow-none relative z-0">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[1320px] table-fixed text-left border-collapse text-xs">
          <thead className="border-b border-slate-900/[0.08] bg-slate-50/70 font-semibold text-secondary">
            <tr>
              <th scope="col" className="w-10 py-3 pl-4">
                <ApprovalCheckbox label="Pilih semua pengajuan yang dapat diproses di halaman ini" checked={allSelected}
                  disabled={loading || Boolean(error) || busy || !eligibleIds.length}
                  mixed={selectedIds.length > 0 && !allSelected} onChange={togglePage} />
              </th>
              <th scope="col" className="w-12 px-2 py-3 text-center">No</th>
              <th scope="col" className="w-[225px] px-4 py-3">
                Mahasiswa
              </th>
              <th scope="col" className="w-[135px] whitespace-nowrap px-4 py-3">
                Tanggal Pengajuan
              </th>
              <th scope="col" className="whitespace-nowrap px-4 py-3">
                Usulan Topik & Periode
              </th>
              <th scope="col" className="w-[152px] whitespace-nowrap px-4 py-3">
                Pemeriksaan Berkas
              </th>
              <th scope="col" className="w-[152px] whitespace-nowrap px-4 py-3">
                Pemeriksaan Nilai
              </th>
              <th scope="col" className="w-[185px] whitespace-nowrap px-4 py-3">
                Status Pengajuan
              </th>
              <th scope="col" className="w-28 px-4 py-3 text-center">
                Aksi
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-900/[0.05] text-ink">
            {loading ? (
              <TableSkeletonRows count={5} columns={columns} />
            ) : error ? (
              <TableErrorState colSpan={columns} error={error} onRetry={onRetry} />
            ) : items.length === 0 ? (
              <TableEmptyState
                colSpan={columns}
                icon={IconClipboardCheck}
                title="Belum ada antrean pengajuan KP"
                description="Belum ada mahasiswa yang mengajukan Kerja Praktik pada periode ini."
                filteredTitle="Pengajuan tidak ditemukan"
                filteredDescription="Tidak ada data pengajuan KP yang sesuai dengan kriteria filter atau pencarian Anda."
                hasActiveFilter={hasActiveFilter}
                onResetFilter={onResetFilter}
              />
            ) : (
              items.map((item, index) => {
                const rowNumber = (pagination.page - 1) * pagination.limit + index + 1;
                const mahasiswa = item.mahasiswa || {};
                const periode = item.periode_akademik || {};
                const topik = item.versi_topik || {};
                const nama = mahasiswa.nama_lengkap || 'Tanpa Nama';
                const nim = mahasiswa.nim || '-';

                return (
                  <tr
                    key={item.id}
                    className="transition-colors duration-150 hover:bg-slate-50/50"
                  >
                    <td className="py-3 pl-4">
                      <ApprovalCheckbox checked={selectedIds.includes(item.id)}
                        disabled={busy || !eligibleIds.includes(item.id)}
                        label={`Pilih pengajuan ${mahasiswa.nama_lengkap || `#${item.id}`}`}
                        onChange={() => toggle?.(item.id)} />
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-[11px] text-muted">{rowNumber}</td>
                    <td className="px-4 py-3">
                      <div className="truncate font-bold text-ink" title={nama}>
                        {nama}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-muted" title={nim}>
                        {nim}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-secondary">
                      {formatShortDate(item.diajukan_at)}
                    </td>

                    {/* Usulan Topik & Periode */}
                    <td className="px-4 py-3">
                      <div
                        className="truncate font-medium text-ink"
                        title={topik.judul_penelitian || '-'}
                      >
                        {topik.judul_penelitian || '(Judul belum diset)'}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-muted">
                        <IconBriefcase className="size-3 shrink-0" />
                        <span className="truncate">
                          {periode.tahun_ajaran} ({periode.semester})
                        </span>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      <CategoryBadge status={item.status_pemeriksaan_berkas} />
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      <CategoryBadge status={item.status_pemeriksaan_akademik} />
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusPengajuanBadge status={item.status_pengajuan} />
                    </td>

                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item.id)}
                        {...prefetchOnIntent(() => onPrefetch?.(item.id))}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow-2xs transition focus:outline-hidden ${
                          item.status_pengajuan === 'DIAJUKAN'
                            ? 'bg-brand text-white hover:bg-brand-hover'
                            : 'border border-line bg-white text-secondary hover:bg-subtle hover:text-ink'
                        }`}
                      >
                        <IconClipboardCheck className="size-3.5" />
                        Periksa
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Baris Pagination */}
      {pagination.total > 0 && <div className="border-t border-line px-4">
        <AdminPagination pagination={pagination} onPageChange={onPageChange}
          loading={loading} unit="pengajuan" />
      </div>}
    </div>
  );
}
