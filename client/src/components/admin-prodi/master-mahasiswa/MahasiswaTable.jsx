import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import {
  IconAcademicCap,
  IconCheckCircle,
  IconEdit,
  IconEye,
  IconLockClosed,
  IconTrash,
  IconUser,
} from '../../common/Icons.jsx';
import MahasiswaStatusBadge from './MahasiswaStatusBadge.jsx';
import { prefetchOnIntent } from '../../../utils/detailQuery.js';

export default function MahasiswaTable({
  students = [],
  loading = false,
  refreshing = false,
  error = '',
  onRetry,
  hasActiveFilter = false,
  onResetFilter,
  onView,
  onPrefetch,
  onEdit,
  onToggleStatus,
  onDelete,
  footer,
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm shadow-none">
      <div className="overflow-x-auto scrollbar-thin focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
        role="region" aria-label="Daftar mahasiswa" tabIndex={0}>
        <table aria-busy={loading || refreshing} className="w-full min-w-[64rem] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-900/[0.06] bg-slate-50/70 text-[10px] font-bold text-secondary uppercase tracking-wider">
              <th scope="col" className="min-w-36 py-3.5 pl-6 pr-3">NIM / NIK</th>
              <th scope="col" className="min-w-64 px-3 py-3.5">Nama Lengkap & Akun</th>
              <th scope="col" className="min-w-44 px-3 py-3.5">Prodi & Angkatan</th>
              <th scope="col" className="min-w-52 px-3 py-3.5">Kontak & Domisili</th>
              <th scope="col" className="min-w-24 px-3 py-3.5">Status Akun</th>
              <th scope="col" className="min-w-40 py-3.5 pl-3 pr-6 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-900/[0.04]">
            {loading ? (
              <TableSkeletonRows count={5} columns={6} />
            ) : error ? (
              <TableErrorState colSpan={6} error={error} onRetry={onRetry} />
            ) : students.length === 0 ? (
              <TableEmptyState
                colSpan={6}
                icon={IconUser}
                title="Belum ada data mahasiswa"
                description="Belum ada data mahasiswa yang terdaftar di program studi."
                filteredTitle="Data mahasiswa tidak ditemukan"
                filteredDescription="Tidak ada data mahasiswa yang cocok dengan kriteria pencarian atau filter angkatan yang dipilih."
                hasActiveFilter={hasActiveFilter}
                onResetFilter={onResetFilter}
              />
            ) : (
              students.map((student) => (
                <tr
                  key={student.id}
                  className="whitespace-nowrap hover:bg-slate-50/70 transition-colors duration-150 group"
                >
                  {/* Kolom 1: NIM / NIK */}
                  <td className="py-3.5 pl-6 pr-3 align-middle">
                    <div className="font-mono text-xs sm:text-sm font-bold text-ink">
                      {student.nim}
                    </div>
                    <div className="text-[11px] font-mono text-muted mt-0.5">
                      NIK: {student.nik_kependudukan || '-'}
                    </div>
                  </td>

                  {/* Kolom 2: Nama Lengkap & Email */}
                  <td className="py-3.5 px-3 align-middle">
                    <div className="font-semibold text-xs sm:text-sm text-ink">
                      {student.nama_lengkap}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {student.email || '-'}
                    </div>
                  </td>

                  {/* Kolom 3: Program Studi & Angkatan */}
                  <td className="py-3.5 px-3 align-middle">
                    <div className="text-xs font-medium text-ink flex items-center gap-1.5">
                      <IconAcademicCap className="size-3.5 text-muted shrink-0" />
                      <span>{student.program_studi?.nama_prodi || 'Sistem Informasi'}</span>
                    </div>
                    <div className="mt-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/60">
                        {student.tahun_angkatan ? `Angkatan ${student.tahun_angkatan}` : 'Angkatan -'}
                      </span>
                    </div>
                  </td>

                  {/* Kolom 4: Kontak & Domisili */}
                  <td className="py-3.5 px-3 align-middle">
                    <div className="text-xs text-ink font-medium">
                      {student.no_telepon || '-'}
                    </div>
                    <div className="text-[11px] text-muted mt-0.5">
                      {student.tempat_lahir ? `${student.tempat_lahir}, ` : ''}
                      {student.alamat || '-'}
                    </div>
                  </td>

                  {/* Kolom 5: Status Akun */}
                  <td className="py-3.5 px-3 align-middle">
                    <MahasiswaStatusBadge status={student.status_akun} />
                  </td>

                  {/* Kolom 6: Aksi Cepat */}
                  <td className="py-3.5 pl-3 pr-6 align-middle text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      {/* Lihat Detail */}
                      <button
                        type="button"
                        onClick={() => onView && onView(student)}
                        {...prefetchOnIntent(() => onPrefetch?.(student.id))}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-brand hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Lihat Detail Profil"
                      >
                        <IconEye className="size-4" />
                      </button>

                      {/* Edit Profil */}
                      <button
                        type="button"
                        onClick={() => onEdit && onEdit(student)}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                        title="Edit Data Mahasiswa"
                      >
                        <IconEdit className="size-4" />
                      </button>

                      {/* Toggle Status Akun */}
                      <button
                        type="button"
                        onClick={() => onToggleStatus && onToggleStatus(student)}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          student.status_akun === 'AKTIF'
                            ? 'text-slate-600 hover:text-amber-700 hover:bg-amber-50'
                            : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50'
                        }`}
                        title={student.status_akun === 'AKTIF' ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                      >
                        {student.status_akun === 'AKTIF' ? (
                          <IconLockClosed className="size-4" />
                        ) : (
                          <IconCheckCircle className="size-4" />
                        )}
                      </button>

                      {/* Hapus Mahasiswa */}
                      <button
                        type="button"
                        onClick={() => onDelete && onDelete(student)}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Hapus Mahasiswa"
                      >
                        <IconTrash className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {footer && <div className="border-t border-line px-6">{footer}</div>}
    </div>
  );
}

