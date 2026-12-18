import { useQuery } from '@tanstack/react-query';
import { Link, useOutlet, useSearchParams } from 'react-router-dom';
import AdminPagination from '../../components/admin-prodi/shared/AdminPagination.jsx';
import ContentState, { ContentStatePanel } from '../../components/common/ContentState.jsx';
import { IconEye } from '../../components/common/Icons.jsx';
import PageTitle from '../../components/common/PageTitle.jsx';
import TableSkeletonRows from '../../components/common/TableSkeletonRows.jsx';
import LecturerAssignmentFilters from '../../components/kaprodi/LecturerAssignmentFilters.jsx';
import { KAPRODI_WORKSPACE_STAGES, readKaprodiWorkspaceStage } from '../../services/academicStage.js';
import { fetchQuotaPeriods } from '../../services/kaprodiFinalisasiKp.js';
import { fetchReviewerWorkload, kaprodiReviewerKpErrorMessage } from '../../services/kaprodiReviewerKp.js';

const cell = 'px-4 py-3.5 align-middle first:pl-6 last:pr-6';

function ReviewerWorkloadTable({ query, searched, detailPath, onPageChange }) {
  const empty = query.isSuccess && !query.data.items.length;
  return (
    <section className="overflow-hidden rounded-[18px] border border-line bg-white" aria-label="Penugasan aktif per Reviewer">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[38rem] text-left text-sm text-ink">
          <thead className="border-b border-line bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-secondary">
            <tr>
              <th scope="col" className={cell}>Kode dosen</th>
              <th scope="col" className={cell}>Nama dosen</th>
              <th scope="col" className={cell + ' text-center'}>Penugasan aktif</th>
              <th scope="col" className={cell + ' text-right'}>Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {query.isPending && <TableSkeletonRows columns={4} />}
            {(query.isError || empty) && <tr><td colSpan={4} className="px-4 py-10">
              {query.isError ? <ContentState title="Daftar Reviewer gagal dimuat" error
                description={kaprodiReviewerKpErrorMessage(query.error, 'Gagal memuat beban review.')}
                onAction={query.refetch} busy={query.isFetching} />
                : <ContentState title={searched ? 'Dosen tidak ditemukan' : 'Belum ada dosen Reviewer'} />}
            </td></tr>}
            {query.isSuccess && query.data.items.map((lecturer) => (
              <tr key={lecturer.id} className="hover:bg-slate-50/70">
                <td className={cell + ' whitespace-nowrap font-mono'}>{lecturer.kode_dosen}</td>
                <th scope="row" className={cell + ' min-w-40 font-semibold'}>{lecturer.nama_lengkap}</th>
                <td className={cell + ' text-center tabular-nums'}>{lecturer.jumlah_penugasan_aktif}</td>
                <td className={cell + ' text-right'}>
                  <Link to={detailPath(lecturer.id)} aria-label={'Lihat penugasan Reviewer ' + lecturer.nama_lengkap}
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-line text-brand hover:bg-brand-soft">
                    <IconEye className="size-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {query.isSuccess && <div className="border-t border-line px-4">
        <AdminPagination pagination={query.data.pagination} onPageChange={onPageChange} unit="dosen" loading={query.isFetching} />
      </div>}
    </section>
  );
}

function ReviewerWorkloadList() {
  const [params, setParams] = useSearchParams();
  const stage = readKaprodiWorkspaceStage(params.get('tahap'));
  const requestedScope = params.get('cakupan');
  const scope = requestedScope === 'GABUNGAN' || KAPRODI_WORKSPACE_STAGES.includes(requestedScope) ? requestedScope : stage;
  const q = (params.get('q') ?? '').trim().slice(0, 100);
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 143165577 ? requestedPage : 1;
  const periods = useQuery({ queryKey: ['kaprodi-quota-periods'], queryFn: ({ signal }) => fetchQuotaPeriods(signal) });
  const rows = periods.data ?? [];
  const period = rows.find((row) => String(row.id) === params.get('periode')) ??
    rows.find((row) => row.status_periode === 'AKTIF') ?? rows[0];
  const periodId = period?.id;
  const query = useQuery({ queryKey: ['kaprodi-reviewer-workload', periodId, scope, { q, page }],
    queryFn: ({ signal }) => fetchReviewerWorkload(periodId, { cakupan: scope, q, page }, signal), enabled: Boolean(periodId) });

  function context(changes) {
    return new URLSearchParams({ tahap: stage, periode: String(periodId), cakupan: scope, q, page: String(page), ...changes });
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 2xl:max-w-screen-2xl">
      <header>
        <PageTitle>Beban Review</PageTitle>
        <p className="mt-1 text-sm text-secondary">Lihat jumlah proposal dalam penugasan aktif setiap Reviewer.</p>
      </header>
      {periods.isPending ? <p role="status" className="text-sm text-secondary">Memuat periode akademik?</p>
        : periods.isError ? <ContentStatePanel title="Periode akademik gagal dimuat" error
          description={kaprodiReviewerKpErrorMessage(periods.error, 'Gagal memuat periode.')} onAction={periods.refetch} />
          : !periodId ? <ContentStatePanel title="Periode akademik belum tersedia" />
            : <>
              <LecturerAssignmentFilters periods={rows} periodId={periodId} scope={scope} stages={KAPRODI_WORKSPACE_STAGES} q={q}
                id="reviewer-workload" scopeLabel="Cakupan tahap"
                onFilterChange={(changes) => setParams(context({ ...changes, page: '1' }), { replace: true })} />
              <ReviewerWorkloadTable query={query} searched={Boolean(q)} detailPath={(id) => id + '?' + context()}
                onPageChange={(next) => setParams(context({ page: String(next) }), { replace: true })} />
            </>}
    </div>
  );
}

export default function BebanReviewerPage() {
  const detail = useOutlet();
  return detail ?? <ReviewerWorkloadList />;
}
