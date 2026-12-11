import { getAssignmentInitials } from '../assignmentDisplay.js';
import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import {
  IconAcademicCap,
  IconBriefcase,
  IconCube,
  IconDocumentSearch,
  IconUsers,
} from '../../common/Icons.jsx';
import AdminPagination from '../../admin-prodi/shared/AdminPagination.jsx';
import { canAssignReviewer, canPublishReviewerDraft } from '../../../services/kaprodiReviewerKp.js';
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
 * Badge status verifikasi administratif oleh Admin Prodi (Sederhana & Rapi)
 */
function AdminStatusBadge({ berkasStatus, pengajuanStatus }) {
  if (pengajuanStatus === 'ACC' || berkasStatus === 'OK_LENGKAP') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 text-emerald-800 text-[11px] font-semibold whitespace-nowrap">
        <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
        <span>ACC Admin</span>
      </span>
    );
  }
  if (pengajuanStatus === 'TIDAK_ACC') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-rose-200/80 bg-rose-50/80 text-rose-700 text-[11px] font-semibold whitespace-nowrap">
        <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
        <span>Ditolak</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-blue-200/80 bg-blue-50/80 text-blue-700 text-[11px] font-semibold whitespace-nowrap">
      <span className="size-1.5 rounded-full bg-blue-500 shrink-0" />
      <span>Menunggu</span>
    </span>
  );
}

const reviewStatuses = {
  BELUM_DITUGASKAN: { label: 'Belum ditugaskan', style: 'border-line bg-subtle text-secondary' },
  DALAM_REVIEW: { label: 'Dalam review', style: 'border-amber-200 bg-amber-50 text-amber-800' },
  REVIEW_SELESAI: { label: 'Layak', style: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
};

function ReviewerStatusBadge({ status, count, approved }) {
  const { label, style } = reviewStatuses[status] ?? reviewStatuses.BELUM_DITUGASKAN;
  return (
    <>
      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style}`}>
        {label}
      </span>
      {status === 'DALAM_REVIEW' && (
        <p className="mt-1 text-[11px] text-secondary">{approved} dari {count} menyatakan layak</p>
      )}
    </>
  );
}

const columnCount = 7;

/**
 * Tabel Antrean Penugasan Reviewer Kaprodi (Cross-Stage)
 *
 * @param {object} props
 * @param {Array} props.items - Daftar pengajuan
 * @param {boolean} [props.loading] - State loading
 * @param {object} props.pagination - Metadata pagination
 * @param {Function} props.onPageChange - Handler ganti halaman
 * @param {Array<number>} [props.selectedIds=[]] - Array ID pengajuan yang dicentang
 * @param {Function} props.onToggleSelect - Handler centang satu baris
 * @param {Function} props.onToggleSelectAll - Handler centang semua baris di halaman aktif
 * @param {Function} props.onOpenAssign - Handler saat tombol "Tugaskan" atau "Kelola" diklik
 * @param {Function} [props.onPrefetch] - Memuat detail lebih awal saat tombol aksi ditunjuk
 * @param {Function} props.onResetFilter - Handler reset filter pada empty state
 * @param {boolean} [props.hasActiveFilter] - Penanda ada filter aktif
 * @param {string} [props.stage='KP'] - Tahap akademik ('KP' | 'ISCP')
 */
export default function ReviewerTable({
  items = [],
  loading = false,
  pagination = { page: 1, limit: 15, total: 0, total_pages: 1 },
  onPageChange,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
  onOpenAssign,
  onPrefetch,
  onResetFilter,
  hasActiveFilter = false,
  error = '',
  onRetry,
  stage = 'KP',
}) {
  const StageIcon = stage === 'TA' ? IconAcademicCap : stage === 'ISCP' ? IconCube : IconBriefcase;
  const selectableItems = items.filter(canPublishReviewerDraft);
  const allCurrentPageSelected =
    selectableItems.length > 0 && selectableItems.every((item) => selectedIds.includes(item.id));
  const someCurrentPageSelected =
    selectableItems.some((item) => selectedIds.includes(item.id)) &&
    !allCurrentPageSelected;

  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm shadow-none overflow-hidden flex flex-col relative z-0">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-900/[0.08] bg-slate-50/70 text-secondary uppercase text-[10px] font-bold tracking-wider">
              <th scope="col" className="w-10 px-4 py-3.5 text-center">
                <input
                  type="checkbox"
                  aria-label="Pilih semua draf siap di halaman ini"
                  checked={allCurrentPageSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someCurrentPageSelected;
                  }}
                  onChange={onToggleSelectAll}
                  disabled={loading || selectableItems.length === 0}
                  className="rounded border-slate-900/20 text-brand focus:ring-brand/30 size-3.5 cursor-pointer disabled:cursor-not-allowed"
                />
              </th>
              <th scope="col" className="px-4 py-3.5 min-w-[200px]">
                Mahasiswa
              </th>
              <th scope="col" className="px-4 py-3.5 min-w-[260px]">
                Judul Proposal & Periode
              </th>
              <th scope="col" className="px-4 py-3.5 min-w-[120px] whitespace-nowrap">
                Status Admin
              </th>
              <th scope="col" className="px-4 py-3.5 min-w-[120px] whitespace-nowrap">
                Status Reviewer
              </th>
              <th scope="col" className="px-4 py-3.5 min-w-[120px] whitespace-nowrap">
                Jumlah Reviewer
              </th>
              <th scope="col" className="px-4 py-3.5 min-w-[110px] text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/[0.05] text-ink">
            {loading ? (
              <TableSkeletonRows columns={columnCount} />
            ) : error ? (
              <TableErrorState
                colSpan={columnCount}
                title="Gagal Memuat Antrean Penugasan"
                error={error}
                onRetry={onRetry}
              />
            ) : items.length === 0 ? (
              <TableEmptyState
                colSpan={columnCount}
                hasActiveFilter={hasActiveFilter}
                onResetFilter={onResetFilter}
                icon={<StageIcon className="size-6 text-muted" />}
                title={`Belum ada antrean pengajuan ${stage}`}
                filteredTitle="Tidak ada pengajuan yang cocok"
                description={`Belum ada mahasiswa yang mengirim pengajuan ${stage} pada periode ini.`}
                filteredDescription="Coba sesuaikan kata kunci pencarian atau ubah filter status yang diterapkan."
              />
            ) : (
              // Data Rows
              items.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                const nim = item.mahasiswa?.nim || '-';
                const nama = item.mahasiswa?.nama_lengkap || '-';
                const judul = item.versi_topik?.judul_penelitian || item.judul_terkini || 'Judul belum diisi';
                const periode = item.periode_akademik
                  ? `${item.periode_akademik.tahun_ajaran} (${item.periode_akademik.semester})`
                  : null;
                const tanggalKirim = formatShortDate(item.diajukan_at);
                const reviewerCount = item.jumlah_reviewer_aktif ?? 0;
                const canAssign = canAssignReviewer(item);

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors duration-150 hover:bg-white/90 ${
                      isSelected ? 'bg-brand/[0.04]' : ''
                    }`}
                  >
                    {/* Checkbox Selection */}
                    <td className="px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Pilih pengajuan ${nama}`}
                        checked={isSelected}
                        disabled={!canPublishReviewerDraft(item)}
                        onChange={() => onToggleSelect && onToggleSelect(item.id)}
                        className="rounded border-slate-900/20 text-brand focus:ring-brand/30 size-3.5 cursor-pointer"
                      />
                    </td>

                    {/* Mahasiswa Info */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-full bg-slate-100 border border-slate-900/[0.08] flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                          {getAssignmentInitials(nama)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-ink leading-tight truncate">
                            {nama}
                          </p>
                          <p className="text-[11px] text-muted font-mono mt-0.5">
                            {nim}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Judul & Periode */}
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink leading-snug line-clamp-2" title={judul}>
                        {judul}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                        {periode && <span>{periode}</span>}
                        {periode && tanggalKirim !== '-' && <span>•</span>}
                        {tanggalKirim !== '-' && <span>Kirim: {tanggalKirim}</span>}
                      </div>
                    </td>

                    {/* Status Admin */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <AdminStatusBadge
                        berkasStatus={item.status_pemeriksaan_berkas}
                        pengajuanStatus={item.status_pengajuan}
                      />
                    </td>

                    {/* Status Reviewer */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <ReviewerStatusBadge status={item.status_review} count={reviewerCount}
                        approved={item.jumlah_reviewer_layak_terkini ?? 0} />
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-semibold text-ink">{reviewerCount} Reviewer</span>
                      {item.draf_reviewer?.pilihan.length > 0 && (
                        <p className="mt-1 text-xs text-brand">
                          {canPublishReviewerDraft(item) ? 'Draf siap ditetapkan' : 'Draf terkunci'}
                        </p>
                      )}
                    </td>

                    {/* Tombol Aksi */}
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      {!canAssign ? (
                        <button
                          type="button"
                          onClick={() => onOpenAssign && onOpenAssign(item)}
                          {...prefetchOnIntent(() => onPrefetch?.(item.id))}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-900/[0.12] bg-white/90 hover:bg-white text-secondary hover:text-ink px-2.5 py-1.5 text-xs font-semibold shadow-none transition-colors cursor-pointer"
                          title="Lihat rincian proposal & penugasan"
                        >
                          <IconDocumentSearch className="size-3" />
                          <span>Lihat Detail</span>
                        </button>
                      ) : reviewerCount === 0 ? (
                        <button
                          type="button"
                          onClick={() => onOpenAssign && onOpenAssign(item)}
                          {...prefetchOnIntent(() => onPrefetch?.(item.id))}
                          className="inline-flex items-center gap-1 rounded-lg bg-brand hover:bg-brand-hover text-white px-2.5 py-1.5 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                        >
                          <IconDocumentSearch className="size-3" />
                          <span>Susun draf</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenAssign && onOpenAssign(item)}
                          {...prefetchOnIntent(() => onPrefetch?.(item.id))}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-900/[0.12] bg-white/90 hover:bg-white text-secondary hover:text-ink px-2.5 py-1.5 text-xs font-semibold shadow-none transition-colors cursor-pointer"
                        >
                          <IconUsers className="size-3" />
                          <span>Kelola draf</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {!loading && items.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-900/[0.06] bg-slate-50/50">
          <AdminPagination
            pagination={pagination}
            onPageChange={onPageChange}
            loading={loading}
            unit="pengajuan"
          />
        </div>
      )}
    </div>
  );
}

