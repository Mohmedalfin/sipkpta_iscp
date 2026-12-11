import { IconAcademicCap, IconEye } from '../../common/Icons.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import AdminPagination from '../../admin-prodi/shared/AdminPagination.jsx';
import { apiErrorMessage } from '../../../services/apiError.js';
import { COMPLETION_STATUS } from './CompletionSummary.jsx';

const columns = ['Mahasiswa', 'Periode', 'Bimbingan tervalidasi', 'Kesiapan', 'Aksi'];
const columnCount = columns.length + 1;
const checkbox = 'size-4 rounded border-line accent-brand disabled:opacity-40';

function CompletionRow({ row, selected, onSelect, onDetail, refreshing }) {
  const { minimal, tervalidasi } = row.requirements.bimbingan;
  const status = COMPLETION_STATUS[row.status];
  return (
    <tr className="hover:bg-subtle/60">
      <td className="px-4 py-3 text-center">
        <input type="checkbox" className={checkbox} checked={selected} disabled={!row.is_eligible || refreshing}
          aria-label={'Pilih ' + row.mahasiswa.nama_lengkap}
          onChange={(event) => onSelect(row.pengajuan_id, event.target.checked)} />
      </td>
      <td className="px-4 py-3">
        <p className="font-semibold text-ink">{row.mahasiswa.nama_lengkap}</p>
        <p className="mt-0.5 text-muted">{row.mahasiswa.nim}{row.nomor_pengajuan ? ' · ' + row.nomor_pengajuan : ''}</p>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-secondary">{row.periode.tahun_ajaran} {row.periode.semester}</td>
      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-ink">
        {tervalidasi}{minimal == null ? ' sesi' : ' / ' + minimal + ' sesi'}
      </td>
      <td className="px-4 py-3">
        <span className={'inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ' + status.badge}>{status.label}</span>
      </td>
      <td className="px-4 py-3 text-right">
        <button type="button" aria-label={'Lihat detail ' + row.mahasiswa.nama_lengkap}
          className="inline-grid size-9 place-items-center rounded-lg text-secondary hover:bg-subtle hover:text-brand focus-visible:ring-2 focus-visible:ring-brand"
          onClick={() => onDetail(row.pengajuan_id)}>
          <IconEye className="size-4" />
        </button>
      </td>
    </tr>
  );
}

export default function CompletionTable({ stage, query, selection, eligibleIds, onSelect, onSelectPage, onDetail, onPage, onReset, hasFilters }) {
  const { items = [], pagination } = query.data ?? {};
  const loading = query.isPending || query.isPlaceholderData;
  const allSelected = Boolean(eligibleIds.length) && selection.size === eligibleIds.length;
  const reload = () => query.refetch({ cancelRefetch: false });
  return (
    <div className="overflow-hidden rounded-[18px] border border-line bg-white">
      <div className="overflow-x-auto scrollbar-thin" role="region" aria-label={'Daftar penyelesaian ' + stage} tabIndex={0}>
        <table className="w-full min-w-[760px] border-collapse text-left text-xs" aria-busy={query.isFetching}>
          <thead className="border-b border-line bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-secondary">
            <tr>
              <th className="w-12 px-4 py-3 text-center" scope="col">
                <input type="checkbox" className={checkbox} aria-label="Pilih semua pengajuan siap ACC pada halaman ini"
                  checked={allSelected} disabled={!eligibleIds.length || query.isFetching || query.isError}
                  ref={(input) => { if (input) input.indeterminate = selection.size > 0 && !allSelected; }}
                  onChange={(event) => onSelectPage(event.target.checked)} />
              </th>
              {columns.map((column) => <th key={column} scope="col" className="px-4 py-3 last:text-right">{column}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading ? <TableSkeletonRows columns={columnCount} />
              : query.isError ? <TableErrorState colSpan={columnCount} onRetry={reload}
                error={apiErrorMessage(query.error, { fallback: 'Daftar penyelesaian ' + stage + ' belum dapat dimuat.' })} />
                : items.length ? items.map((row) => <CompletionRow key={row.pengajuan_id} row={row}
                  selected={selection.has(row.pengajuan_id)} onSelect={onSelect} onDetail={onDetail} refreshing={query.isFetching} />)
                  : <TableEmptyState colSpan={columnCount} icon={IconAcademicCap} onResetFilter={onReset} hasActiveFilter={hasFilters}
                    title={'Belum Ada Mahasiswa Bimbingan ' + stage}
                    description={'Pengajuan ' + stage + ' mahasiswa bimbingan Anda akan tampil di sini.'} />}
          </tbody>
        </table>
      </div>
      {pagination?.total > 0 && !query.isError && (
        <div className="border-t border-line bg-slate-50/40 px-4">
          <AdminPagination pagination={pagination} loading={query.isFetching} onPageChange={onPage} unit="pengajuan" />
        </div>
      )}
    </div>
  );
}
