import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import { IconArrowRight, IconClipboardCheck } from '../../common/Icons.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import AdminPagination from '../shared/AdminPagination.jsx';
import ApprovalCheckbox from '../verifikasi-pengajuan-bersama/ApprovalCheckbox.jsx';
import { prefetchOnIntent } from '../../../utils/detailQuery.js';

function formatDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export default function DataDiriTable({
  students, pagination, initialLoading, isFetching, error, loadStudentList, handleOpenReview, onPrefetch,
  hasActiveFilter, onResetFilter, onPageChange, selection,
}) {
  const { eligibleIds, selectedIds, toggle, togglePage, busy } = selection;
  const allSelected = eligibleIds.length > 0 && selectedIds.length === eligibleIds.length;
  const columns = 7;
  return (
  <div className="relative rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm overflow-hidden shadow-none">
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs table-fixed min-w-[1000px]">
        <colgroup>
          <col className="w-10" />
          <col className="w-12" />
          <col />
          <col className="w-[170px]" />
          <col className="w-[180px]" />
          <col className="w-[160px]" />
          <col className="w-[160px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-slate-900/[0.08] bg-slate-50/70 font-semibold text-secondary">
            <th scope="col" className="py-3.5 pl-4">
              <ApprovalCheckbox label="Pilih semua mahasiswa yang dapat diverifikasi di halaman ini"
                checked={allSelected} mixed={selectedIds.length > 0 && !allSelected}
                disabled={initialLoading || isFetching || Boolean(error) || busy || !eligibleIds.length} onChange={togglePage} />
            </th>
            <th scope="col" className="px-2 py-3.5 text-center">No</th>
            <th scope="col" className="px-4 py-3.5">Mahasiswa</th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">Kelengkapan Berkas</th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">Status Verifikasi</th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">Pemeriksaan Terakhir</th>
            <th scope="col" className="px-4 py-3.5 text-center">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-900/[0.06]">
          {initialLoading ? (
            <TableSkeletonRows count={5} columns={columns} />
          ) : error ? (
            <TableErrorState colSpan={columns} error={error} onRetry={loadStudentList} />
          ) : students.length === 0 ? (
            <TableEmptyState
              colSpan={columns}
              icon={IconClipboardCheck}
              title="Belum ada data mahasiswa"
              description="Saat ini belum ada data mahasiswa yang terdaftar dalam antrean verifikasi program studi."
              filteredTitle="Data mahasiswa tidak ditemukan"
              filteredDescription="Tidak ada data mahasiswa yang cocok dengan kriteria pencarian atau filter yang dipilih."
              hasActiveFilter={hasActiveFilter}
              onResetFilter={onResetFilter}
            />
          ) : (
            students.map((student, index) => {
              const isComplete = student.lengkap;
              const progress = student.jumlah_wajib ? student.jumlah_terunggah / student.jumlah_wajib * 100 : 0;
              const rowNumber = (pagination.page - 1) * pagination.limit + index + 1;

              return (
                <tr
                  key={student.id}
                  className="hover:bg-blue-50/30 transition-colors group"
                >
                  <td className="py-4 pl-4">
                    <ApprovalCheckbox label={`Pilih mahasiswa ${student.nama_lengkap}`}
                      checked={selectedIds.includes(student.id)} disabled={isFetching || busy || !eligibleIds.includes(student.id)}
                      onChange={() => toggle(student.id)} />
                  </td>
                  <td className="px-2 py-4 text-center font-mono text-[11px] text-muted">{rowNumber}</td>
                  <td className="px-4 py-4">
                    <div className="min-w-0">
                      <p className="font-bold text-ink text-xs truncate group-hover:text-brand transition-colors" title={student.nama_lengkap}>
                        {student.nama_lengkap}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-muted" title={student.nim}>
                        {student.nim}
                      </p>
                    </div>
                  </td>

                  {/* Kelengkapan Berkas (0-6) */}
                  <td className="whitespace-nowrap px-4 py-4">
                    <div className="space-y-1 max-w-[130px]">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-secondary">
                          {student.jumlah_terunggah} dari {student.jumlah_wajib} Berkas
                        </span>
                        <span
                          className={`font-bold font-mono text-[10px] ${
                            isComplete ? 'text-emerald-600' : 'text-amber-600'
                          }`}
                        >
                          {isComplete ? '100%' : `${Math.round(progress)}%`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-900/[0.06] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isComplete ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Status Verifikasi Badge */}
                  <td className="whitespace-nowrap px-4 py-4">
                    <StatusBadge status={student.status_verifikasi} />
                  </td>

                  {/* Tanggal Terakhir */}
                  <td className="whitespace-nowrap px-4 py-4 text-secondary">
                    <span className="text-[11px]">
                      {formatDate(student.diverifikasi_at || student.diperiksa_at)}
                    </span>
                  </td>

                  {/* Action Button: Periksa Berkas */}
                  <td className="px-4 py-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleOpenReview(student.id, index)}
                      {...prefetchOnIntent(() => onPrefetch?.(student.id))}
                      className="group/btn whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl border border-blue-200/80 bg-blue-50/80 hover:bg-blue-600 hover:border-blue-600 text-blue-700 hover:text-white px-3.5 py-1.5 text-xs font-semibold shadow-none transition-all duration-150 cursor-pointer"
                    >
                      <span>Periksa Berkas</span>
                      <IconArrowRight className="size-3 text-blue-500 group-hover/btn:text-white group-hover/btn:translate-x-0.5 transition-all duration-150" />
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>

    {/* 6. Pagination Footer Bar */}
    {!initialLoading && !error && pagination.total_items > 0 && (
      <div className="border-t border-line px-6">
        <AdminPagination pagination={pagination} onPageChange={onPageChange}
          loading={isFetching} unit="mahasiswa" />
      </div>
    )}
  </div>
  );
}
