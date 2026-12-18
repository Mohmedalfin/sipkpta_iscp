import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import AdminPagination from '../../admin-prodi/shared/AdminPagination.jsx';
import BimbinganStatusBadge, { BimbinganJenisBadge } from '../../common/BimbinganStatusBadge.jsx';
import {
  IconEye,
  IconPaperClip,
  IconUsers,
} from '../../common/Icons.jsx';
import { canSelectBimbingan } from '../../../utils/bimbinganSelection.js';
import { guidancePrimaryButtonClass } from './BimbinganNavigation.jsx';

import { formatGuidancePeriod, formatShortDate } from '../../../utils/bimbinganFormat.js';

/**
 * Tabel Interaktif Antrean & Riwayat Bimbingan Mahasiswa untuk Dosen Pembimbing
 *
 * @param {object} props
 * @param {Array} props.items - Daftar log bimbingan
 * @param {boolean} [props.loading] - State loading
 * @param {string} [props.error] - Pesan kesalahan
 * @param {Function} [props.onRetry] - Handler coba lagi
 * @param {boolean} [props.hasActiveFilter] - Penanda filter aktif
 * @param {Function} [props.onResetFilter] - Handler reset filter
 * @param {object} props.pagination - Data pagination
 * @param {Function} props.onPageChange - Handler ganti halaman
 * @param {Array<number>} [props.selectedIds] - Daftar ID bimbingan terpilih untuk aksi massal
 * @param {Function} [props.onToggleSelect] - Handler toggle seleksi per baris
 * @param {Function} [props.onToggleSelectAll] - Handler toggle seleksi seluruh halaman
 * @param {Function} props.onOpenReview - Handler buka modal telaah/keputusan
 */
export default function BimbinganTable({
  items = [],
  applications,
  loading = false,
  error = '',
  onRetry,
  hasActiveFilter = false,
  onResetFilter,
  pagination = { page: 1, limit: 10, total: 0, total_pages: 1 },
  onPageChange,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
  onOpenReview,
}) {
  // Hanya item berstatus MENUNGGU_VALIDASI yang eligible untuk validasi massal
  const eligibleItems = items.filter(canSelectBimbingan);
  const allEligibleSelected =
    eligibleItems.length > 0 &&
    eligibleItems.every((item) => selectedIds.includes(item.id));
  const someEligibleSelected =
    eligibleItems.length > 0 &&
    eligibleItems.some((item) => selectedIds.includes(item.id)) &&
    !allEligibleSelected;

  return (
    <div className="overflow-hidden rounded-[18px] border border-line bg-white">
      <div className="overflow-x-auto scrollbar-thin" role="region" aria-label="Daftar sesi bimbingan" tabIndex={0}>
        <table className="w-full min-w-[1100px] border-collapse text-left text-xs" aria-busy={loading}>
          <thead className="border-b border-line bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-secondary">
            <tr>
              {/* Checkbox Kolom Seleksi Massal */}
              <th scope="col" className="px-4 py-3 w-12 text-center">
                <input
                  type="checkbox"
                  aria-label="Pilih semua sesi bimbingan yang menunggu validasi pada halaman ini"
                  checked={allEligibleSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = someEligibleSelected;
                  }}
                  onChange={onToggleSelectAll}
                  disabled={loading || eligibleItems.length === 0}
                  className="rounded border-slate-300 text-brand focus:ring-brand/40 size-4 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                />
              </th>
              <th scope="col" className="px-4 py-3 min-w-[200px]">
                {applications ? "Pengajuan & Periode" : "Mahasiswa"}
              </th>
              <th scope="col" className="px-4 py-3 w-32 whitespace-nowrap">
                Sesi & Versi
              </th>
              <th scope="col" className="px-4 py-3 w-40 whitespace-nowrap">
                Jenis & Tanggal
              </th>
              <th scope="col" className="px-4 py-3 min-w-[240px]">
                Ringkasan Materi Bimbingan
              </th>
              <th scope="col" className="px-4 py-3 min-w-[200px]">
                Catatan Anda
              </th>
              <th scope="col" className="px-4 py-3 w-40 min-w-[145px] whitespace-nowrap">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-right w-24 whitespace-nowrap">
                Aksi
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line text-ink">
            {loading ? (
              <TableSkeletonRows count={5} columns={8} />
            ) : error ? (
              <TableErrorState colSpan={8} error={error} onRetry={onRetry} />
            ) : items.length === 0 ? (
              <TableEmptyState
                colSpan={8}
                icon={IconUsers}
                title="Tidak Ada Antrean Bimbingan"
                description="Belum ada catatan konsultasi atau bimbingan yang diajukan oleh mahasiswa bimbingan Anda."
                filteredTitle="Sesi bimbingan tidak ditemukan"
                filteredDescription="Tidak ada log bimbingan yang sesuai dengan filter atau kata kunci pencarian Anda."
                hasActiveFilter={hasActiveFilter}
                onResetFilter={onResetFilter}
              />
            ) : (
              items.map((item) => {
                const mahasiswa = item.pengajuan?.mahasiswa || {};
                const application = applications?.get(item.pengajuan_id);
                const period = application?.periode_akademik;
                const isSelected = selectedIds.includes(item.id);
                const isEligibleForBulk = canSelectBimbingan(item);

                const initials = mahasiswa.nama_lengkap
                  ? mahasiswa.nama_lengkap
                      .split(' ')
                      .filter(Boolean)
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()
                  : 'MH';

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors duration-150 hover:bg-slate-50/70 ${
                      isSelected ? 'bg-indigo-50/40' : ''
                    }`}
                  >
                    {/* Checkbox Baris */}
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Pilih bimbingan sesi #${item.id} mahasiswa ${mahasiswa.nama_lengkap || ''}`}
                        checked={isSelected}
                        onChange={() => onToggleSelect && onToggleSelect(item.id)}
                        disabled={!isEligibleForBulk && !isSelected}
                        title={
                          isEligibleForBulk
                            ? 'Pilih untuk validasi massal'
                            : 'Sesi ini tidak tersedia untuk validasi massal'
                        }
                        className="rounded border-slate-300 text-brand focus:ring-brand/40 size-4 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                      />
                    </td>

                    {/* Kolom Mahasiswa */}
                    <td className="px-4 py-3">
                      {applications ? (
                        <>
                          <p className="font-semibold text-ink">{application?.nomor_pengajuan || '#' + item.pengajuan_id}</p>
                          {period && <p className="mt-0.5 text-[11px] text-muted">{formatGuidancePeriod(period)}</p>}
                        </>
                      ) : <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-full bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-700 font-bold text-[11px] shrink-0">
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-ink leading-tight truncate" title={mahasiswa.nama_lengkap}>
                            {mahasiswa.nama_lengkap || 'Nama Mahasiswa'}
                          </p>
                          <p className="text-[11px] text-muted font-mono mt-0.5">
                            NIM: {mahasiswa.nim || '-'}
                          </p>
                        </div>
                      </div>}
                    </td>

                    {/* Kolom Sesi & Versi */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold text-ink">
                        Sesi #{item.id}
                      </div>
                      <div className="text-[11px] text-muted mt-0.5">
                        Kirim ke-{item.versi_pengiriman_terakhir || 1}
                      </div>
                    </td>

                    {/* Kolom Jenis & Tanggal */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <BimbinganJenisBadge jenis={item.jenis_bimbingan} />
                      <div className="text-[11px] text-secondary mt-1">
                        {formatShortDate(item.tanggal_bimbingan)}
                      </div>
                    </td>

                    {/* Kolom Ringkasan Materi */}
                    <td className="px-4 py-3">
                      <p className="text-secondary line-clamp-2 leading-relaxed" title={item.ringkasan}>
                        {item.ringkasan || <span className="italic text-muted">Belum ada ringkasan materi</span>}
                      </p>
                    </td>

                    {/* Kolom Catatan Pembimbing */}
                    <td className="px-4 py-3">
                      {item.catatan_pembimbing_terakhir ? (
                        <p className="line-clamp-2 border-l-2 border-slate-300 pl-2.5 leading-relaxed text-secondary whitespace-pre-line"
                          title={item.catatan_pembimbing_terakhir}>
                          {item.catatan_pembimbing_terakhir}
                        </p>
                      ) : (
                        <span className="text-muted" aria-label="Belum ada catatan">—</span>
                      )}
                    </td>

                    {/* Kolom Status Bimbingan */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <BimbinganStatusBadge status={item.status_bimbingan} />
                    </td>

                    {/* Kolom Aksi */}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenReview && onOpenReview(item)}
                        className={guidancePrimaryButtonClass}
                        title="Telaah dan periksa sesi bimbingan ini"
                      >
                        <IconEye className="size-3.5 shrink-0" />
                        <span>Telaah</span>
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
      {!loading && !error && items.length > 0 && (
        <div className="border-t border-line bg-slate-50/40 px-4">
          <AdminPagination
            pagination={pagination}
            onPageChange={onPageChange}
            loading={loading}
            unit="sesi bimbingan"
          />
        </div>
      )}
    </div>
  );
}
