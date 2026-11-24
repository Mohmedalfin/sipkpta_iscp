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
 * @param {boolean} [props.loading] - State loading
 * @param {string} [props.error] - Pesan error
 * @param {Function} [props.onRetry] - Handler coba lagi bila error
 */
export default function IscpAdminTable({
  items = [],
  pagination = { page: 1, limit: 15, total: 0, total_pages: 1 },
  onPageChange,
  onOpenDetail,
  loading = false,
  error = '',
  onRetry,
  hasActiveFilter = false,
  onResetFilter,
}) {
  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm shadow-none overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-900/[0.08] bg-slate-50/70 text-secondary font-semibold">
              <th className="py-3 px-4 w-12 text-center">No</th>
              <th className="py-3 px-4 min-w-[200px]">Mahasiswa</th>
              <th className="py-3 px-4 min-w-[260px]">Jalur & Usulan Judul ISCP</th>
              <th className="py-3 px-4 min-w-[140px]">Pemeriksaan Berkas</th>
              <th className="py-3 px-4 min-w-[140px]">Pemeriksaan Nilai</th>
              <th className="py-3 px-4 min-w-[150px]">Status Pengajuan</th>
              <th className="py-3 px-4 w-28 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/[0.05]">
            {loading ? (
              <TableSkeletonRows columns={7} count={5} />
            ) : error ? (
              <TableErrorState colSpan={7} error={error} onRetry={onRetry} />
            ) : items.length === 0 ? (
              <TableEmptyState
                colSpan={7}
                hasActiveFilter={hasActiveFilter}
                onResetFilter={onResetFilter}
                icon={<IconClipboardCheck className="size-6 text-muted" />}
                title="Belum ada antrean pengajuan ISCP"
                description="Belum ada mahasiswa yang mengajukan ISCP pada periode ini."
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
                    {/* No */}
                    <td className="py-3 px-4 text-center font-mono text-muted text-[11px]">
                      {rowNumber}
                    </td>

                    {/* Mahasiswa */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-ink shrink-0 text-xs">
                          {nama.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-ink text-xs truncate max-w-[180px]">
                            {nama}
                          </p>
                          <p className="text-[11px] font-mono text-muted">{nim}</p>
                        </div>
                      </div>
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
                            {isLanjut ? 'LANJUT KP' : 'TOPIK BARU'}
                          </span>
                          <span className="text-[10px] text-muted">{periode}</span>
                        </div>
                        <p className="text-xs text-ink font-medium leading-relaxed line-clamp-2 max-w-sm">
                          {judul}
                        </p>
                      </div>
                    </td>

                    {/* Berkas Persyaratan */}
                    <td className="py-3 px-4">
                      <CategoryBadge status={row.status_pemeriksaan_berkas} />
                    </td>

                    {/* Nilai / Akademik */}
                    <td className="py-3 px-4">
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
                    <td className="py-3 px-4">
                      <StatusPengajuanBadge status={row.status_pengajuan} />
                    </td>

                    {/* Tombol Periksa */}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(row.id)}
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
