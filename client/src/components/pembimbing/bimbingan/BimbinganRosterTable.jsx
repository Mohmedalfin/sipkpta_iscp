import { Link } from 'react-router-dom';
import AdminPagination from '../../admin-prodi/shared/AdminPagination.jsx';
import { IconEye, IconUsers } from '../../common/Icons.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import { formatGuidancePeriod } from '../../../utils/bimbinganFormat.js';

const columns = [
  { label: 'Mahasiswa', className: 'w-[21%] min-w-40' },
  { label: 'Judul pengajuan', className: 'w-[40%] min-w-64' },
  { label: 'Periode akademik', className: 'w-32' },
  { label: 'Jumlah sesi', className: 'w-24 text-center' },
  { label: 'Menunggu validasi', className: 'w-32 text-center' },
  { label: 'Aksi', className: 'w-16 text-right' },
];

function ApplicationTitles({ applications = [], periods }) {
  if (!applications.length) return <span className="text-muted">Judul belum tersedia</span>;

  const showPeriod = periods.length > 1;
  const periodsById = showPeriod ? new Map(periods.map((period) => [period.id, period])) : null;
  return (
    <ul className="space-y-2.5">
      {applications.map(({ id, judul_penelitian, periode_akademik_id }) => {
        const period = periodsById?.get(periode_akademik_id);
        return (
          <li key={id}>
            <p className={judul_penelitian ? 'wrap-anywhere text-sm leading-snug font-medium text-ink' : 'text-muted'}>
              {judul_penelitian || 'Judul belum tersedia'}
            </p>
            {period && <p className="mt-0.5 text-[11px] text-muted">{formatGuidancePeriod(period)}</p>}
          </li>
        );
      })}
    </ul>
  );
}

export default function BimbinganRosterTable({ query, error, hasFilter, onReset, onPageChange, detailLink }) {
  const { items = [], pagination } = query.data ?? {};
  const reload = () => query.refetch({ cancelRefetch: false });
  return (
    <div className="overflow-hidden rounded-[18px] border border-line bg-white">
      <div className="overflow-x-auto scrollbar-thin" role="region" aria-label="Daftar mahasiswa bimbingan" tabIndex={0}>
        <table className="w-full min-w-[840px] border-collapse text-left text-xs" aria-busy={query.isFetching}>
          <thead className="border-b border-line bg-slate-50/70 text-[10px] font-semibold uppercase tracking-wide text-secondary">
            <tr>{columns.map(({ label, className }) => (
              <th key={label} scope="col" className={'whitespace-nowrap px-3 py-3 first:pl-4 last:pr-4 ' + className}>{label}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {query.isPending ? <TableSkeletonRows columns={columns.length} />
              : query.isLoadingError ? <TableErrorState colSpan={columns.length} error={error} onRetry={reload} />
                : !items.length ? <TableEmptyState colSpan={columns.length} icon={IconUsers}
                  title="Belum Ada Mahasiswa Bimbingan" description="Mahasiswa yang ditugaskan kepada Anda akan tampil di sini."
                  filteredTitle="Mahasiswa tidak ditemukan" filteredDescription="Coba kata kunci atau periode lain."
                  hasActiveFilter={hasFilter} onResetFilter={onReset} />
                  : items.map((student) => (
                    <tr key={student.id} className="transition-colors hover:bg-slate-50/70 focus-within:bg-brand-soft/60">
                      <td className="py-3.5 pr-3 pl-4">
                        <p className="wrap-anywhere text-[13px] leading-snug font-semibold text-ink">{student.nama_lengkap}</p>
                        <p className="mt-0.5 whitespace-nowrap font-mono text-[11px] text-muted">{student.nim}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <ApplicationTitles applications={student.pengajuan} periods={student.periode} />
                      </td>
                      <td className="px-3 py-3.5 text-secondary">
                        <div className="flex flex-wrap gap-x-2 gap-y-1">
                          {student.periode.map((period) => (
                            <span key={period.id} className="whitespace-nowrap">{formatGuidancePeriod(period)}</span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-center tabular-nums">
                        {student.jumlah_sesi
                          ? <span className="font-semibold text-ink">{student.jumlah_sesi}</span>
                          : <span className="text-muted">Belum ada sesi</span>}
                      </td>
                      <td className="px-3 py-3.5 text-center tabular-nums text-secondary">{student.menunggu_validasi}</td>
                      <td className="py-3.5 pr-4 pl-3 text-right">
                        <Link to={detailLink(student.id)}
                          className="inline-grid size-11 place-items-center rounded-lg text-secondary transition-colors hover:bg-subtle hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/40 sm:size-9"
                          title="Lihat detail bimbingan"
                          aria-label={'Lihat detail bimbingan ' + student.nama_lengkap}>
                          <IconEye className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
          </tbody>
        </table>
      </div>
      {pagination?.total > 0 && (
        <div className="border-t border-line bg-slate-50/40 px-4">
          <AdminPagination pagination={pagination} onPageChange={onPageChange} loading={query.isFetching} unit="mahasiswa" />
        </div>
      )}
    </div>
  );
}
