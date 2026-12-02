import { useLayoutEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'react-router-dom';
import AdminPagination from '../admin-prodi/shared/AdminPagination.jsx';
import ContentState, { ContentStatePanel } from '../common/ContentState.jsx';
import { IconCalendar, IconUser } from '../common/Icons.jsx';
import TableSkeletonRows from '../common/TableSkeletonRows.jsx';
import AssignmentListSearch from './AssignmentListSearch.jsx';

const positiveId = (value) => /^[1-9]\d*$/.test(value ?? '') && Number(value) <= 2147483647 ? Number(value) : null;
const sources = { KAPRODI: 'Manual', WARISAN: 'Warisan' };
const statuses = { AKTIF: 'Aktif', NONAKTIF: 'Nonaktif' };
const cell = 'px-4 py-3.5 align-middle first:pl-6 last:pr-6';

function LecturerIdentity({ data, unit, countLabel }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-4 sm:p-6" aria-label="Identitas dosen">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <IconUser className="size-7 shrink-0 text-brand" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="break-words text-lg font-bold text-ink">{data.dosen.nama_lengkap}</h2>
            <p className="text-sm text-secondary">{data.dosen.kode_dosen}</p>
          </div>
        </div>
        <div>
          <p className="text-xs text-muted">{countLabel}</p>
          <p className="text-xl font-bold text-ink">{data.pagination.total} {unit}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-3 text-sm text-secondary">
        <span className="inline-flex items-center gap-2">
          <IconCalendar className="size-4" aria-hidden="true" /> {data.periode.tahun_ajaran} · {data.periode.semester}
        </span>
        <span>Cakupan {data.cakupan === 'GABUNGAN' ? 'gabungan' : 'khusus ' + data.cakupan}</span>
      </div>
    </section>
  );
}

function AssignmentStudents({ query, search, onSearch, onPage, settings }) {
  const data = query.data;
  const columns = settings.showSource ? 5 : 4;
  return (
    <section className="overflow-hidden rounded-[18px] border border-slate-900/[0.08] bg-white" aria-labelledby={settings.id + '-list'}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
        <h2 id={settings.id + '-list'} className="text-base font-bold text-ink">{settings.listTitle}</h2>
        <div className="w-full sm:max-w-sm">
          <AssignmentListSearch key={search} id={settings.id + '-search'} value={search}
            label="Cari nama atau NIM mahasiswa" placeholder="Cari nama atau NIM mahasiswa…" onSearch={onSearch} />
        </div>
      </div>
      <div className="overflow-x-auto">
        <table aria-busy={query.isFetching} className="w-full min-w-[720px] border-collapse text-left text-xs text-ink">
          <thead className="border-y border-slate-900/[0.06] bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-secondary">
            <tr>
              <th scope="col" className={cell + ' min-w-40 w-1/4'}>Mahasiswa / NIM</th>
              <th scope="col" className={cell + ' w-20 text-center'}>Tahap</th>
              <th scope="col" className={cell + ' min-w-48'}>{settings.proposalLabel}</th>
              {settings.showSource && <th scope="col" className={cell + ' w-36'}>Asal penetapan</th>}
              <th scope="col" className={cell + ' w-24 text-center'}>Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/[0.05]">
            {query.isPending && <TableSkeletonRows columns={columns} />}
            {query.isError && <tr><td colSpan={columns} className="px-4 py-10">
              <ContentState title={settings.errorTitle} error onAction={query.refetch}
                description={settings.errorMessage(query.error, 'Gagal memuat daftar penugasan.')} />
            </td></tr>}
            {query.isSuccess && (data.items.length ? data.items.map((item) => {
              const { mahasiswa, tahap_akademik: tahap, versi_topik: topik } = item.pengajuan;
              return (
                <tr key={item.id} className="transition-colors hover:bg-slate-50/70">
                  <th scope="row" className={cell + ' break-words font-bold leading-snug'}>
                    {mahasiswa.nama_lengkap}<span className="mt-0.5 block whitespace-nowrap font-mono text-[11px] font-normal text-muted">{mahasiswa.nim}</span>
                  </th>
                  <td className={cell + ' text-center font-semibold'}>{tahap.kode_tahap}</td>
                  <td className={cell + ' max-w-80 break-words leading-relaxed'}>{topik?.judul_penelitian ?? '—'}</td>
                  {settings.showSource && <td className={cell}>{sources[item.sumber_penugasan] ?? item.sumber_penugasan}</td>}
                  <td className={cell + ' text-center'}>
                    <span className={'inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ' + (item.status_penugasan === 'AKTIF'
                      ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700' : 'border-line bg-subtle text-secondary')}>
                      {statuses[item.status_penugasan] ?? item.status_penugasan}
                    </span>
                  </td>
                </tr>
              );
            }) : <tr><td colSpan={columns} className="px-4 py-10">
              <ContentState title={search ? 'Mahasiswa tidak ditemukan' : settings.emptyTitle}
                description={search ? 'Coba cari dengan nama atau NIM lain.' : 'Belum ada penugasan aktif pada periode dan cakupan ini.'} />
            </td></tr>)}
          </tbody>
        </table>
      </div>
      {query.isSuccess && <div className="border-t border-line px-4">
        <AdminPagination pagination={data.pagination} onPageChange={onPage} loading={query.isFetching} unit={settings.unit} />
      </div>}
    </section>
  );
}

export default function LecturerAssignmentDetail({ settings }) {
  const { dosenId } = useParams();
  const [params, setParams] = useSearchParams();
  const lecturerId = positiveId(dosenId);
  const periodId = positiveId(params.get('periode'));
  const scope = params.get('cakupan');
  const search = (params.get('mahasiswa_q') ?? '').trim().slice(0, 100);
  const page = positiveId(params.get('mahasiswa_page')) ?? 1;
  const ready = Boolean(lecturerId && periodId && settings.scopes.includes(scope) && page <= 143165577);
  const assignments = useQuery({
    queryKey: [settings.queryFamily, periodId, scope, lecturerId, { search, page }],
    queryFn: ({ signal }) => settings.fetchAssignments(periodId, lecturerId, { cakupan: scope, q: search, page }, signal),
    enabled: ready,
    ...settings.queryOptions?.(scope),
  });

  useLayoutEffect(() => {
    const scroller = document.getElementById('main-content');
    if (scroller) scroller.scrollTop = 0;
  }, [lecturerId]);

  function updateSearch(q, nextPage = 1) {
    const next = new URLSearchParams(params);
    if (q) next.set('mahasiswa_q', q);
    else next.delete('mahasiswa_q');
    next.set('mahasiswa_page', String(nextPage));
    setParams(next, { replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 2xl:max-w-screen-2xl">
      <header>
        <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{settings.title}</h1>
        <p className="mt-1 text-sm text-secondary">{settings.description}</p>
      </header>
      {!ready ? <ContentStatePanel error title={settings.invalidTitle} description="Buka detail dari daftar kuota dengan periode dan cakupan yang sesuai." />
        : <>
          {assignments.data && <LecturerIdentity data={assignments.data} unit={settings.unit} countLabel={settings.countLabel} />}
          <AssignmentStudents query={assignments} search={search} onSearch={updateSearch}
            onPage={(next) => updateSearch(search, next)} settings={settings} />
        </>}
    </div>
  );
}
