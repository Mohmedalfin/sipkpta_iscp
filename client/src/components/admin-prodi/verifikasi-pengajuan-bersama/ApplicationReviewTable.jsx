import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import {
  IconCheckCircle,
  IconClipboardCheck,
  IconCalendarClock,
  IconCube,
  IconDocumentText,
  IconExclamationTriangle,
  IconUser,
} from '../../common/Icons.jsx';
import AdminPagination from '../shared/AdminPagination.jsx';
import ApprovalCheckbox from './ApprovalCheckbox.jsx';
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
 * Tabel Daftar Antrean Pengajuan ISCP Admin Prodi
 * 
 * @param {object} props
 * @param {Array} props.items - Daftar pengajuan dari API
 * @param {object} props.pagination - Data pagination { page, limit, total, total_pages }
 * @param {Function} props.onPageChange - Handler ganti halaman
 * @param {Function} props.onOpenDetail - Handler saat tombol 'Periksa' diklik
 * @param {Function} [props.onPrefetch] - Memuat detail lebih awal saat tombol 'Periksa' ditunjuk
 * @param {boolean} [props.loading] - State loading
 * @param {string} [props.error] - Pesan error
 * @param {Function} [props.onRetry] - Handler coba lagi bila error
 */
export default function ApplicationReviewTable({
  stage,
  prerequisiteStage,
  items = [],
  pagination = { page: 1, limit: 15, total: 0, total_pages: 1 },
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
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm shadow-none overflow-hidden flex flex-col">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[1320px] table-fixed text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-900/[0.08] bg-slate-50/70 text-secondary font-semibold">
              <th scope="col" className="w-10 py-3 pl-4">
                <ApprovalCheckbox label="Pilih semua pengajuan yang dapat diproses di halaman ini" checked={allSelected}
                  mixed={selectedIds.length > 0 && !allSelected} disabled={loading || Boolean(error) || busy || !eligibleIds.length}
                  onChange={togglePage} />
              </th>
              <th scope="col" className="w-12 px-2 py-3 text-center">No</th>
              <th scope="col" className="w-[225px] px-4 py-3">Mahasiswa</th>
              <th scope="col" className="w-[135px] whitespace-nowrap px-4 py-3">Tanggal Pengajuan</th>
              <th scope="col" className="whitespace-nowrap px-4 py-3">Jalur & Usulan Judul {stage}</th>
              <th scope="col" className="w-[152px] whitespace-nowrap px-4 py-3">Pemeriksaan Berkas</th>
              <th scope="col" className="w-[152px] whitespace-nowrap px-4 py-3">Pemeriksaan Nilai</th>
              <th scope="col" className="w-[185px] whitespace-nowrap px-4 py-3">Status Pengajuan</th>
              <th scope="col" className="w-28 px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/[0.05]">
            {loading ? (
              <TableSkeletonRows columns={columns} count={5} />
            ) : error ? (
              <TableErrorState colSpan={columns} error={error} onRetry={onRetry} />
            ) : items.length === 0 ? (
              <TableEmptyState
                colSpan={columns}
                hasActiveFilter={hasActiveFilter}
                onResetFilter={onResetFilter}
                icon={<IconClipboardCheck className="size-6 text-muted" />}
                title={`Belum ada antrean pengajuan ${stage}`}
                description={`Belum ada mahasiswa yang mengajukan ${stage} pada periode ini.`}
                filteredTitle="Pengajuan tidak ditemukan"
                filteredDescription="Tidak ada data pengajuan yang cocok dengan filter atau kata kunci pencarian Anda."
              />
            ) : (
              items.map((row, idx) => {
                const rowNumber = (pagination.page - 1) * pagination.limit + idx + 1;
                const isLanjut = row.pilihan_topik === 'LANJUT';
                const nama = row.mahasiswa?.nama_lengkap || '-';
                const nim = row.mahasiswa?.nim || '-';
                const judul = row.versi_topik?.judul_penelitian || '-';
                const periode = row.periode_akademik
                  ? `${row.periode_akademik.tahun_ajaran} ${row.periode_akademik.semester}`
                  : '-';

                return (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/60 transition-colors group"
                  >
                    <td className="py-3 pl-4">
                      <ApprovalCheckbox label={`Pilih pengajuan ${nama === '-' ? '#' + row.id : nama}`}
                        checked={selectedIds.includes(row.id)} disabled={busy || !eligibleIds.includes(row.id)}
                        onChange={() => toggle?.(row.id)} />
                    </td>
                    <td className="py-3 px-2 text-center font-mono text-muted text-[11px]">
                      {rowNumber}
                    </td>

                    {/* Mahasiswa */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-ink shrink-0 text-xs">
                          {nama.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-ink" title={nama}>
                            {nama}
                          </p>
                          <p className="truncate font-mono text-[11px] text-muted" title={nim}>{nim}</p>
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap py-3 px-4 text-secondary">
                      {formatShortDate(row.diajukan_at)}
                    </td>

                    {/* Jalur & Judul */}
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              isLanjut
                                ? 'bg-brand/10 text-brand border border-brand/20'
                                : 'bg-amber-500/10 text-amber-800 border border-amber-300'
                            }`}
                          >
                            <IconCube className="size-2.5" />
                            {isLanjut ? `LANJUT ${prerequisiteStage}` : 'TOPIK BARU'}
                          </span>
                          <span className="whitespace-nowrap text-[10px] text-muted">{periode}</span>
                        </div>
                        <p className="truncate text-xs font-medium leading-relaxed text-ink" title={judul}>
                          {judul}
                        </p>
                      </div>
                    </td>

                    {/* Berkas Persyaratan */}
                    <td className="whitespace-nowrap py-3 px-4">
                      <CategoryBadge status={row.status_pemeriksaan_berkas} />
                    </td>

                    {/* Nilai / Akademik */}
                    <td className="whitespace-nowrap py-3 px-4">
                      <div className="space-y-0.5">
                        <CategoryBadge status={row.status_pemeriksaan_akademik} />
                        {row.ipk_saat_pengajuan !== null && (
                          <p className="text-[10px] text-muted">
                            IPK: {row.ipk_saat_pengajuan} • {row.jumlah_sks_saat_pengajuan} SKS
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Status Pengajuan */}
                    <td className="whitespace-nowrap py-3 px-4">
                      <StatusPengajuanBadge status={row.status_pengajuan} />
                    </td>

                    {/* Tombol Periksa */}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(row.id)}
                        {...prefetchOnIntent(() => onPrefetch?.(row.id))}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-900/[0.12] bg-white px-3 py-1.5 text-xs font-bold text-ink hover:bg-brand hover:text-white hover:border-brand transition-colors cursor-pointer shadow-2xs"
                      >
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

      {/* Pagination Footer */}
      {!loading && !error && pagination.total > 0 && (
        <div className="border-t border-slate-900/[0.06] p-3">
          <AdminPagination
            pagination={pagination}
            onPageChange={onPageChange}
          />
        </div>
      )}
    </div>
  );
}
