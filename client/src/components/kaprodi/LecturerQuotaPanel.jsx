import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchQuotaPeriods, fetchSupervisorQuotas, kaprodiFinalisasiKpErrorMessage, saveSupervisorQuota,
} from '../../services/kaprodiFinalisasiKp.js';
import { fetchReviewerQuotas, kaprodiReviewerKpErrorMessage, saveReviewerQuota } from '../../services/kaprodiReviewerKp.js';

const control = 'min-h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand';
function quotaScopes(stage, combinedLabel) {
  return [
    { value: stage, label: `Khusus ${stage}` },
    { value: 'GABUNGAN', label: combinedLabel },
  ];
}

function SupervisorLoad({ lecturer, scope }) {
  const { beban, kuota, sisa } = lecturer;
  if (!beban) return null;
  return (
    <div className="space-y-1 text-xs text-secondary">
      <p>{beban.total} terpakai · {beban.warisan} warisan · {beban.manual} manual · {beban.reservasi} reservasi</p>
      {scope === 'GABUNGAN' && <p>{Object.entries(beban.per_tahap)
        .map(([stage, load]) => `${stage} ${load.total}`).join(' · ')}</p>}
      {!lecturer.konflik_cakupan && <p>Sisa penetapan manual {sisa ?? 0}{kuota && beban.total > kuota.batas_kuota
        ? ' · Pemakaian melebihi batas manual' : ''}</p>}
    </div>
  );
}

function QuotaRow({ lecturer, periodId, scope, queryKey, saveQuota, errorMessage, supervisor }) {
  const client = useQueryClient();
  const [limit, setLimit] = useState(null);
  const savedLimit = lecturer.kuota?.batas_kuota ?? (supervisor ? null : 0);
  const current = limit ?? String(savedLimit ?? '');
  const mutation = useMutation({
    mutationFn: (value) => saveQuota(periodId, lecturer.id, { cakupan: scope, batas_kuota: value }),
    onSuccess: (kuota) => {
      client.setQueryData(queryKey, (previous) => previous && ({
        ...previous,
        items: previous.items.map((row) => row.id === lecturer.id ? { ...row, kuota,
          ...(row.terpakai !== undefined ? { sisa: Math.max(0, kuota.batas_kuota - row.terpakai) } : {}),
        } : row),
      }));
      void client.invalidateQueries({ queryKey: queryKey.slice(0, supervisor ? 3 : 2) });
      setLimit(null);
    },
  });

  function save(event) {
    event.preventDefault();
    if (current.trim() && (Number(current) !== savedLimit || lecturer.konflik_cakupan) && !mutation.isPending) mutation.mutate(Number(current));
  }

  const conflict = lecturer.konflik_cakupan;
  return (
    <li className="border-t border-line py-3">
      <form onSubmit={save} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <p className="text-sm font-semibold text-ink">{lecturer.nama_lengkap}</p>
          <p className="text-xs text-secondary">{lecturer.kode_dosen} · {conflict
            ? `Kuota aktif di cakupan ${conflict === 'GABUNGAN' ? 'gabungan' : conflict}`
            : savedLimit == null ? 'Batas manual belum diatur' : `${supervisor ? 'Batas manual' : 'Kuota'} ${savedLimit}`}</p>
          {supervisor && <SupervisorLoad lecturer={lecturer} scope={scope} />}
          {supervisor && scope === 'ISCP' && savedLimit == null && !conflict &&
            <p className="text-xs text-secondary">Tidak diperlukan untuk pewarisan.</p>}
          {!supervisor && !conflict && lecturer.terpakai !== undefined && <p className="text-xs text-secondary">
            {lecturer.terpakai} terpakai · {`${lecturer.sisa ?? 0} slot tersisa`}
          </p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input className={control + ' w-24'} type="number" min="0" max="2147483647" step="1" required
            aria-label={`Batas kuota ${lecturer.nama_lengkap}`} value={current} disabled={mutation.isPending}
            onChange={(event) => { setLimit(event.target.value); mutation.reset(); }} />
          <button type="submit" className="min-h-10 rounded-lg bg-brand px-3 text-sm font-semibold text-white disabled:opacity-50"
            disabled={mutation.isPending || !current.trim() || (!conflict && Number(current) === savedLimit)}>
            {mutation.isPending ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
        {mutation.isError && <p role="alert" className="text-xs text-red-700 sm:col-span-2">
          {errorMessage(mutation.error, 'Kuota gagal disimpan.')}
        </p>}
        {mutation.isSuccess && <p role="status" className="text-xs text-emerald-700 sm:col-span-2">Kuota tersimpan.</p>}
      </form>
    </li>
  );
}

export function SupervisorQuotaPanel({ stage, ...props }) {
  return <LecturerQuotaPanel {...props} supervisor kind="bimbingan" lecturerLabel="pembimbing" fetchQuotas={fetchSupervisorQuotas}
    saveQuota={saveSupervisorQuota} errorMessage={kaprodiFinalisasiKpErrorMessage}
    scopes={quotaScopes(stage, 'Gabungan KP, ISCP, dan TA')} refreshInterval={30000}
    note="Kaprodi mengatur batas manual KP setiap periode. Warisan ISCP tetap dihitung sebagai pemakaian. Pada cakupan gabungan, warisan dapat membuat sisa penetapan manual menjadi nol." />;
}

export function ReviewerQuotaPanel({ stage, ...props }) {
  return <LecturerQuotaPanel {...props} kind="Reviewer" lecturerLabel="reviewer" fetchQuotas={fetchReviewerQuotas}
    saveQuota={saveReviewerQuota} errorMessage={kaprodiReviewerKpErrorMessage}
    scopes={quotaScopes(stage, 'Gabungan KP dan ISCP')} refreshInterval={30000}
    note="Kuota berlaku per semester dan terpakai saat penugasan diresmikan. Semester baru dimulai dengan kuota 0. ACC penyelesaian tidak mengembalikan slot." />;
}

function LecturerQuotaPanel({ initialPeriod, kind, lecturerLabel, fetchQuotas, saveQuota, errorMessage, scopes, refreshInterval = false, note, supervisor = false }) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState(null);
  const [scope, setScope] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState({ q: '', page: 1 });
  const periods = useQuery({ queryKey: ['kaprodi-quota-periods'], queryFn: ({ signal }) => fetchQuotaPeriods(signal), enabled: open });
  const periodId = period ?? initialPeriod ?? periods.data?.find((row) => row.status_periode === 'AKTIF')?.id ?? periods.data?.[0]?.id;
  const queryKey = ['kaprodi-lecturer-quotas', kind, periodId, scope, filter];
  const ready = Boolean(open && periodId && scope);
  const quotas = useQuery({ queryKey,
    queryFn: ({ signal }) => fetchQuotas(periodId, { cakupan: scope, ...filter }, signal),
    enabled: ready,
    refetchInterval: ready ? refreshInterval : false,
  });
  const error = periods.error || quotas.error;
  const page = quotas.data?.pagination;

  return (
    <details className="rounded-xl border border-line bg-white p-4" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold text-ink">Atur kuota {kind}</summary>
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
              {scopes.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">
          {errorMessage(error, 'Pengaturan kuota gagal dimuat.')}
          <button type="button" className="ml-2 underline" onClick={() => periods.error ? periods.refetch() : quotas.refetch()}>Coba lagi</button>
        </p>}
        {ready && <>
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
          <p className="text-xs text-secondary">{note}</p>
          {quotas.isPending && <p role="status" className="text-sm text-secondary">Memuat kandidat {lecturerLabel}…</p>}
          {quotas.isSuccess && quotas.data.items.length === 0 && <p className="text-sm text-secondary">Kandidat {lecturerLabel} tidak ditemukan.</p>}
          <ul>
            {quotas.data?.items.map((lecturer) => (
              <QuotaRow key={`${periodId}-${scope}-${lecturer.id}`} lecturer={lecturer} periodId={periodId} scope={scope}
                queryKey={queryKey} saveQuota={saveQuota} errorMessage={errorMessage} supervisor={supervisor} />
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
