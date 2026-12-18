import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import { IconCalendar, IconUsers } from '../common/Icons.jsx';
import ModalHeader from '../common/ModalHeader.jsx';
import { useFocusTrap } from '../../hooks/useFocusTrap.js';
import { useToast } from '../../context/ToastContext.jsx';

const inputClass = 'min-h-9 w-full min-w-0 rounded-xl border border-slate-900/[0.12] bg-white/80 px-3 py-2 text-xs text-ink transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';
const secondaryButton = 'min-h-9 rounded-xl border border-slate-900/[0.08] bg-white/80 px-4 py-2 text-xs font-semibold text-secondary transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50';
const settingsButton = 'inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand/40';
const dateFields = [['tanggal_buka', 'Mulai'], ['tanggal_tutup', 'Akhir']];
const formatWib = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

const scheduleStatus = {
  DIBUKA: 'Sedang dibuka',
  BELUM_DIBUKA: 'Belum dibuka',
  DITUTUP: 'Sudah ditutup',
  NONAKTIF: 'Nonaktif',
  BELUM_DIKONFIGURASI: 'Belum diatur',
};

function ScheduleSummary({ title, period, query, children }) {
  const schedule = period?.jadwal;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-slate-900/[0.08] bg-white px-4 py-3">
      <div className="flex min-w-0 flex-1 basis-72 items-start gap-3">
        <IconCalendar className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-xs text-secondary">
            {query.isPending ? 'Memuat jadwal…' : query.isError ? 'Jadwal gagal dimuat. Buka pengaturan untuk mencoba lagi.' : <>
              {period && <>{period.tahun_ajaran} · {period.semester} · </>}
              {scheduleStatus[schedule?.status_jadwal] ?? 'Jadwal belum diatur'}
              {schedule?.tanggal_buka && schedule?.tanggal_tutup && <>
                {' · '}{formatWib.format(new Date(schedule.tanggal_buka))} – {formatWib.format(new Date(schedule.tanggal_tutup))} WIB
              </>}
            </>}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function selectSchedulePeriod(periods, periodId) {
  return periods.find((period) => period.id === periodId)
    ?? periods.find((period) => period.status_periode === 'AKTIF') ?? periods[0];
}

function ScheduleModal({ stage, initialPeriod, query, queryKey, onClose, onSaved, settings }) {
  const [periodId, setPeriodId] = useState(initialPeriod);
  const [draft, setDraft] = useState(null);
  const [discard, setDiscard] = useState(null);
  const panel = useRef(null);
  const saving = useRef(false);
  const client = useQueryClient();
  const toast = useToast();
  const periods = query.data ?? [];
  const period = selectSchedulePeriod(periods, periodId);
  const schedule = period?.jadwal;
  const baseline = {
    tanggal_buka: schedule?.tanggal_buka?.slice(0, 16) ?? '',
    tanggal_tutup: schedule?.tanggal_tutup?.slice(0, 16) ?? '',
    is_aktif: schedule?.is_aktif ?? true,
  };
  const values = draft ?? baseline;
  const dirty = Object.keys(baseline).some((key) => baseline[key] !== values[key]);
  const valid = Boolean(values.tanggal_buka && values.tanggal_tutup && values.tanggal_buka < values.tanggal_tutup);
  const ready = Boolean(period && !query.isError);
  const mutation = useMutation({
    mutationFn: (payload) => settings.saveSchedule(stage, period.id, payload),
    onSuccess: (jadwal) => {
      client.setQueryData(queryKey, (rows) => rows?.map((row) => row.id === period.id ? { ...row, jadwal } : row));
      void client.invalidateQueries({ queryKey });
      toast.success(settings.successMessage);
      onSaved?.();
      onClose();
    },
    onSettled: () => { saving.current = false; },
  });

  function requestChange(action) {
    if (saving.current) return;
    if (dirty) setDiscard({ action });
    else action();
  }

  const requestClose = () => requestChange(onClose);
  useFocusTrap(panel, !discard, requestClose);

  function changeField(field, value) {
    setDraft((previous) => ({ ...(previous ?? baseline), [field]: value }));
    mutation.reset();
  }

  function save(event) {
    event.preventDefault();
    if (!ready || !dirty || !valid || saving.current) return;
    const timestamp = (field) => values[field] === baseline[field] ? schedule[field] : values[field] + ':00+07:00';
    saving.current = true;
    mutation.mutate({
      tanggal_buka: timestamp('tanggal_buka'),
      tanggal_tutup: timestamp('tanggal_tutup'),
      is_aktif: values.is_aktif,
    });
  }

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-xs sm:p-5">
        <form ref={panel} onSubmit={save} role="dialog" aria-modal={!discard}
          aria-labelledby={settings.id + '-title'} inert={discard ? '' : undefined}
          className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-[22px] bg-white text-ink shadow-2xl">
          <ModalHeader titleId={settings.id + '-title'} title={settings.actionLabel}
            subtitle={settings.description}
            onClose={requestClose} disabled={mutation.isPending} />
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {query.isPending && <p role="status" className="text-sm text-secondary">Memuat jadwal…</p>}
            {query.isError && <p role="alert" className="text-sm text-danger">
              {settings.errorMessage(query.error, 'Jadwal gagal dimuat.')}
              <button type="button" onClick={() => query.refetch()} className="ml-2 underline">Coba lagi</button>
            </p>}
            {query.isSuccess && !period && <p className="text-sm text-secondary">Periode akademik belum tersedia.</p>}
            {period && <fieldset disabled={!ready || mutation.isPending} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor={settings.id + '-period'} className="block text-xs font-semibold text-ink">Periode akademik</label>
                <CustomSelect id={settings.id + '-period'} value={String(period.id)} portalContainerRef={panel}
                  disabled={!ready || mutation.isPending}
                  options={[
                    { value: '', label: 'Pilih periode', disabled: true },
                    ...periods.map((row) => ({ value: String(row.id), label: row.tahun_ajaran + ' · ' + row.semester })),
                  ]}
                  onChange={(value) => {
                    const next = Number(value);
                    if (next === period.id) return;
                    requestChange(() => { setPeriodId(next); setDraft(null); mutation.reset(); });
                  }} />
              </div>
              <p className="text-xs font-medium text-secondary">{scheduleStatus[schedule?.status_jadwal] ?? 'Belum diatur'}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {dateFields.map(([field, label]) => <label key={field} className="grid min-w-0 gap-1.5 text-xs font-semibold text-ink">
                  {label} {settings.processLabel} (WIB)
                  <input type="datetime-local" required value={values[field]} className={inputClass}
                    onChange={(event) => changeField(field, event.target.value)} />
                </label>)}
              </div>
              {values.tanggal_buka && values.tanggal_tutup && !valid &&
                <p className="text-xs text-danger">Akhir {settings.processLabel} harus lebih akhir dari waktu mulai.</p>}
              <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                <input type="checkbox" checked={values.is_aktif} className="size-4 accent-brand"
                  onChange={(event) => changeField('is_aktif', event.target.checked)} />
                Aktifkan jadwal
              </label>
            </fieldset>}
            {mutation.isError && <p role="alert" className="mt-3 text-sm text-danger">
              {kaprodiFinalisasiKpErrorMessage(mutation.error, 'Jadwal gagal disimpan.')}
            </p>}
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-900/[0.06] px-5 py-3 sm:px-6">
            <button type="button" onClick={requestClose} disabled={mutation.isPending} className={secondaryButton}>Batal</button>
            <button type="submit" disabled={!ready || !dirty || !valid || mutation.isPending}
              className="min-h-9 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50">
              {mutation.isPending ? 'Menyimpan…' : 'Simpan jadwal'}
            </button>
          </div>
        </form>
      </div>
      <ConfirmDialog open={Boolean(discard)} title="Buang perubahan jadwal?"
        description="Perubahan yang belum disimpan akan dibuang." variant="warning"
        confirmLabel="Buang perubahan" cancelLabel="Lanjut mengedit" onClose={() => setDiscard(null)}
        onConfirm={() => { const action = discard.action; setDiscard(null); action(); }} />
    </>,
    document.body,
  );
}

export default function ProcessScheduleSettings({ stage, periodId, query, queryKey, settings, onSaved }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const period = selectSchedulePeriod(query.data ?? [], periodId);
  const relatedParams = new URLSearchParams({ tahap: stage });
  if (periodId) relatedParams.set('periode', periodId);

  function closeSchedule() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return (
    <>
      <ScheduleSummary title={settings.title} period={period} query={query}>
        <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
          className={settingsButton + ' bg-brand text-white hover:bg-brand-hover'}>
          <IconCalendar className="size-3.5" aria-hidden="true" /> {settings.actionLabel}
        </button>
        <Link to={settings.relatedPath + '?' + relatedParams}
          className={settingsButton + ' bg-subtle text-ink hover:bg-slate-200'}>
          <IconUsers className="size-3.5" aria-hidden="true" /> {settings.relatedLabel}
        </Link>
      </ScheduleSummary>
      {open && <ScheduleModal stage={stage} initialPeriod={period?.id} query={query} queryKey={queryKey}
        onClose={closeSchedule} onSaved={onSaved} settings={settings} />}
    </>
  );
}
