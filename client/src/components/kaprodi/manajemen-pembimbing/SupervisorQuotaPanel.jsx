import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchQuotaPeriods, fetchSupervisorQuotas, kaprodiFinalisasiKpErrorMessage, saveSupervisorQuota,
} from '../../../services/kaprodiFinalisasiKp.js';

const control = 'min-h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand';

function QuotaRow({ lecturer, periodId, scope, queryKey }) {
  const client = useQueryClient();
  const [limit, setLimit] = useState(null);
  const savedLimit = lecturer.kuota?.batas_kuota;
  const current = limit ?? String(savedLimit ?? '');
  const mutation = useMutation({
    mutationFn: (value) => saveSupervisorQuota(periodId, lecturer.id, { cakupan: scope, batas_kuota: value }),
    onSuccess: (kuota) => {
      client.setQueryData(queryKey, (previous) => previous && ({
        ...previous,
        items: previous.items.map((row) => row.id === lecturer.id ? { ...row, kuota } : row),
      }));
      setLimit(null);
    },
  });

  function save(event) {
    event.preventDefault();
    if (current.trim() && Number(current) !== savedLimit && !mutation.isPending) mutation.mutate(Number(current));
  }

  return (
    <li className="border-t border-line py-3">
      <form onSubmit={save} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <p className="text-sm font-semibold text-ink">{lecturer.nama_lengkap}</p>
          <p className="text-xs text-secondary">{lecturer.kode_dosen} · {savedLimit == null ? 'Kuota belum diatur' : `Kuota ${savedLimit}`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input className={control + ' w-24'} type="number" min="0" max="2147483647" step="1" required
            aria-label={`Batas kuota ${lecturer.nama_lengkap}`} value={current} disabled={mutation.isPending}
            onChange={(event) => { setLimit(event.target.value); mutation.reset(); }} />
          <button type="submit" className="min-h-10 rounded-lg bg-brand px-3 text-sm font-semibold text-white disabled:opacity-50"
            disabled={mutation.isPending || !current.trim() || Number(current) === savedLimit}>
            {mutation.isPending ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
        {mutation.isError && <p role="alert" className="text-xs text-red-700 sm:col-span-2">
          {kaprodiFinalisasiKpErrorMessage(mutation.error, 'Kuota gagal disimpan.')}
        </p>}
        {mutation.isSuccess && <p role="status" className="text-xs text-emerald-700 sm:col-span-2">Kuota tersimpan.</p>}
      </form>
    </li>
  );
}

export default function SupervisorQuotaPanel({ stage, initialPeriod }) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState(null);
  const [scope, setScope] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState({ q: '', page: 1 });
  const periods = useQuery({ queryKey: ['kaprodi-quota-periods'], queryFn: ({ signal }) => fetchQuotaPeriods(signal), enabled: open });
  const periodId = period ?? initialPeriod ?? periods.data?.find((row) => row.status_periode === 'AKTIF')?.id ?? periods.data?.[0]?.id;
  const queryKey = ['kaprodi-supervisor-quotas', periodId, scope, filter];
  const quotas = useQuery({ queryKey,
    queryFn: ({ signal }) => fetchSupervisorQuotas(periodId, { cakupan: scope, ...filter }, signal),
    enabled: Boolean(open && periodId && scope),
  });
  const error = periods.error || quotas.error;
  const page = quotas.data?.pagination;

  return (
    <details className="rounded-xl border border-line bg-white p-4" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold text-ink">Atur kuota bimbingan</summary>
      {open && <div className="mt-4 max-w-4xl space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium text-ink">
            Periode akademik
            <select className={control} value={periodId ?? ''} disabled={!periods.data?.length}
              onChange={(event) => { setPeriod(Number(event.target.value)); setFilter((old) => ({ ...old, page: 1 })); }}>
              {!periods.data?.length && <option value="">Periode belum tersedia</option>}
              {periods.data?.map((row) => <option key={row.id} value={row.id}>{row.tahun_ajaran} · {row.semester}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-ink">
            Cakupan kuota
            <select className={control} value={scope}
              onChange={(event) => { setScope(event.target.value); setFilter((old) => ({ ...old, page: 1 })); }}>
              <option value="">Pilih cakupan kuota</option>
              <option value={stage}>Khusus {stage}</option>
              <option value="GABUNGAN">Gabungan KP, ISCP, dan TA</option>
            </select>
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">
          {kaprodiFinalisasiKpErrorMessage(error, 'Pengaturan kuota gagal dimuat.')}
          <button type="button" className="ml-2 underline" onClick={() => periods.error ? periods.refetch() : quotas.refetch()}>Coba lagi</button>
        </p>}
        {periodId && scope && <>
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
            event.preventDefault();
            setFilter({ q: search.trim(), page: 1 });
          }}>
            <label className="grid flex-1 gap-1 text-sm font-medium text-ink">
              Nama atau kode dosen
              <input className={control} type="search" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <button type="submit" className={control + ' font-semibold'}>Cari dosen</button>
          </form>
          <p className="text-xs text-secondary">Batas tersimpan sebagai konfigurasi Kaprodi. Penerapan pada pilihan mahasiswa masih menunggu aturan slot.</p>
          {quotas.isPending && <p role="status" className="text-sm text-secondary">Memuat kandidat pembimbing…</p>}
          {quotas.isSuccess && quotas.data.items.length === 0 && <p className="text-sm text-secondary">Kandidat pembimbing tidak ditemukan.</p>}
          <ul>
            {quotas.data?.items.map((lecturer) => (
              <QuotaRow key={`${periodId}-${scope}-${lecturer.id}`} lecturer={lecturer} periodId={periodId} scope={scope} queryKey={queryKey} />
            ))}
          </ul>
          {page?.total_pages > 1 && <div className="flex items-center gap-3 text-sm">
            <button className={control + ' disabled:opacity-50'} type="button" disabled={page.page === 1}
              onClick={() => setFilter((old) => ({ ...old, page: page.page - 1 }))}>Sebelumnya</button>
            <span>{page.page} dari {page.total_pages}</span>
            <button className={control + ' disabled:opacity-50'} type="button" disabled={page.page === page.total_pages}
              onClick={() => setFilter((old) => ({ ...old, page: page.page + 1 }))}>Berikutnya</button>
          </div>}
        </>}
      </div>}
    </details>
  );
}
