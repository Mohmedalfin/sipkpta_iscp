import { IconEdit, IconUser } from '../../common/Icons.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import DosenStatusBadge from '../master-dosen/DosenStatusBadge.jsx';
import AdminPagination from '../shared/AdminPagination.jsx';
import { accountPagination } from './accountPresentation.js';
import RoleBadges from './RoleBadges.jsx';

const columns = ['No.', 'Nama Dosen', 'Kode Dosen / NIDN', 'ID Login', 'Status Akun', 'Role', 'Aksi'];

export default function AccountTable({ data, loading, refreshing, error, onRetry, filtered, onReset, onOpen, onPageChange }) {
  const rows = data?.items ?? [];
  const pagination = accountPagination(data?.pagination);
  return <section className="overflow-hidden rounded-[18px] border border-line bg-white">
    <div className="overflow-x-auto">
      <table aria-label="Daftar akun dosen" aria-busy={loading || refreshing} className="w-full min-w-[760px] text-left text-xs">
        <thead className="border-b border-line bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-secondary">
          <tr>{columns.map((column) => <th scope="col" key={column} className="px-4 py-3.5 last:text-right">{column}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {loading ? <TableSkeletonRows count={5} columns={columns.length} /> : error ? (
            <TableErrorState colSpan={columns.length} error={error} onRetry={onRetry} />
          ) : !rows.length ? <TableEmptyState colSpan={columns.length} icon={IconUser} title="Belum ada akun dosen"
            description="Akun yang dibuat melalui Data Dosen akan tampil di sini."
            filteredTitle="Akun dosen tidak ditemukan" filteredDescription="Coba kata kunci atau filter lain."
            hasActiveFilter={filtered} onResetFilter={onReset} /> : rows.map((account, index) => (
            <tr key={account.user_id} className="hover:bg-slate-50">
              <td className="px-4 py-3.5 text-muted">{(pagination.page - 1) * pagination.limit + index + 1}</td>
              <th scope="row" className="px-4 py-3.5 font-semibold text-ink">{account.nama_lengkap}</th>
              <td className="whitespace-nowrap px-4 py-3.5 text-secondary">{account.kode_dosen} / {account.nidn || '–'}</td>
              <td className="px-4 py-3.5 text-secondary">{account.login_id}</td>
              <td className="px-4 py-3.5"><DosenStatusBadge status={account.status_akun} /></td>
              <td className="px-4 py-3.5"><RoleBadges roles={account.roles} /></td>
              <td className="px-4 py-3.5 text-right"><button type="button" onClick={() => onOpen(account)}
                aria-label={`Kelola role ${account.nama_lengkap}`} title="Kelola role"
                className="inline-flex size-9 items-center justify-center text-brand hover:text-brand-pressed focus-visible:outline-2 focus-visible:outline-brand"><IconEdit /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {!error && rows.length > 0 && <div className="border-t border-line px-4">
      <AdminPagination pagination={pagination} loading={refreshing} onPageChange={onPageChange} unit="akun dosen" />
    </div>}
  </section>;
}
