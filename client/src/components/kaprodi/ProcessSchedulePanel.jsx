import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../services/apiError.js';

const statusLabels = {
  DIBUKA: 'Sedang dibuka',
  BELUM_DIBUKA: 'Belum dibuka',
  DITUTUP: 'Sudah ditutup',
  NONAKTIF: 'Nonaktif',
};
const control = 'min-h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand';

function ScheduleForm({ stage, period, queryKey, saveSchedule, processLabel, onSaved }) {
  const schedule = period.jadwal;
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (values) => saveSchedule(stage, period.id, values),
    onSuccess: (jadwal) => {
      client.setQueryData(queryKey, (rows) => rows?.map((row) =>
        row.id === period.id ? { ...row, jadwal } : row));
      onSaved?.();
    },
  });

  function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const timestamp = (field) => {
      const value = form.get(field);
      return schedule?.[field]?.slice(0, 16) === value ? schedule[field] : `${value}:00+07:00`;
    };
    mutation.mutate({
      tanggal_buka: timestamp('tanggal_buka'),
      tanggal_tutup: timestamp('tanggal_tutup'),
      is_aktif: form.has('is_aktif'),
    });
  }

  return (
    <form onSubmit={save} onChange={() => mutation.reset()} className="space-y-3">
      <p className="text-sm text-secondary">
        {schedule ? statusLabels[schedule.status_jadwal] : 'Jadwal belum diatur'}
        {period.status_periode !== 'AKTIF' && ' · Periode akademik belum aktif'}
      </p>
      <fieldset disabled={mutation.isPending} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['tanggal_buka', `Mulai ${processLabel}`],
            ['tanggal_tutup', `Akhir ${processLabel}`],
          ].map(([field, label]) => (
            <label key={field} className="grid gap-1 text-sm font-medium text-ink">
              {label} (WIB)
              <input className={control} name={field} type="datetime-local" required
                defaultValue={schedule?.[field]?.slice(0, 16) ?? ''} />
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" name="is_aktif" defaultChecked={schedule?.is_aktif ?? true} />
          Aktifkan jadwal
        </label>
        <button type="submit" className="min-h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">
          {mutation.isPending ? 'Menyimpan…' : 'Simpan jadwal'}
        </button>
      </fieldset>
      {mutation.isError && <p role="alert" className="text-sm text-red-700">
        {apiErrorMessage(mutation.error, { fallback: 'Jadwal gagal disimpan.' })}
      </p>}
      {mutation.isSuccess && <p role="status" className="text-sm text-emerald-700">Jadwal tersimpan.</p>}
    </form>
  );
}

export default function ProcessSchedulePanel({ stage, query, queryKey, saveSchedule, processLabel, title, onSaved }) {
  const [periodId, setPeriodId] = useState(null);
  const periods = query.data ?? [];
  const period = periods.find((row) => row.id === periodId)
    ?? periods.find((row) => row.status_periode === 'AKTIF') ?? periods[0];

  return (
    <details className="rounded-xl border border-line bg-white p-4">
      <summary className="cursor-pointer font-semibold text-ink">{title}</summary>
      <div className="mt-4 max-w-2xl space-y-3">
        {query.isPending && <p role="status" className="text-sm text-secondary">Memuat jadwal…</p>}
        {query.isError && <p role="alert" className="text-sm text-red-700">
          {apiErrorMessage(query.error, { fallback: 'Jadwal gagal dimuat.' })}
          <button type="button" onClick={() => query.refetch()} className="ml-2 underline">Coba lagi</button>
        </p>}
        {query.isSuccess && !period && <p className="text-sm text-secondary">Periode akademik belum tersedia.</p>}
        {period && <>
          <label className="grid max-w-xs gap-1 text-sm font-medium text-ink">
            Periode akademik
            <select className={control} value={period.id} onChange={(event) => setPeriodId(Number(event.target.value))}>
              {periods.map((row) => <option key={row.id} value={row.id}>{row.tahun_ajaran} · {row.semester}</option>)}
            </select>
          </label>
          <ScheduleForm key={period.id} stage={stage} period={period} queryKey={queryKey}
            saveSchedule={saveSchedule} processLabel={processLabel} onSaved={onSaved} />
        </>}
      </div>
    </details>
  );
}
