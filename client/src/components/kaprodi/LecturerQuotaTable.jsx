import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import ContentState from '../common/ContentState.jsx';
import { IconEye } from '../common/Icons.jsx';
import TableSkeletonRows from '../common/TableSkeletonRows.jsx';
import AdminPagination from '../admin-prodi/shared/AdminPagination.jsx';

const columnClass = 'px-4 py-3.5 align-middle first:pl-6 last:pr-6';
const quotaButton = 'inline-flex h-8 min-w-20 items-center justify-center whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50';

function QuotaRow({ lecturer, periodId, scope, draft, onDraftChange, onOpenDetail, detailTo, settings }) {
  const client = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const saving = useRef(false);
  const saved = settings.getSavedLimit(lecturer);
  const value = draft ?? String(saved ?? '');
  const parsed = Number(value);
  const valid = /^\d+$/.test(value) && Number.isInteger(parsed) && parsed <= 2147483647;
  const conflict = lecturer.konflik_cakupan;
  const canSave = valid && (parsed !== saved || Boolean(conflict));
  const detailLabel = settings.detailLabel + ' ' + lecturer.nama_lengkap;
  const formId = settings.id + '-quota-' + lecturer.id;
  const periodKey = ['kaprodi-lecturer-quotas', settings.kind, periodId];
  const mutation = useMutation({
    mutationKey: ['save-lecturer-quota', settings.kind],
    mutationFn: () => settings.saveQuota(periodId, lecturer.id, { cakupan: scope, batas_kuota: parsed }),
    onSuccess: async (quota) => {
      client.setQueriesData({ queryKey: [...periodKey, scope] }, (previous) =>
        previous && { ...previous, items: previous.items.map((row) => row.id === lecturer.id
          ? { ...row, kuota: { ...row.kuota, ...quota },
            ...('batas_manual' in row && { batas_manual: quota.batas_kuota }), konflik_cakupan: null } : row) });
      onDraftChange(null);
      await client.invalidateQueries({ queryKey: periodKey });
    },
    onSettled: () => { saving.current = false; },
  });

  function save() {
    if (!canSave || saving.current) return;
    saving.current = true;
    setConfirm(false);
    mutation.mutate();
  }

  return (
    <tr className="transition-colors hover:bg-slate-50/70">
      <td className={columnClass + ' whitespace-nowrap font-mono font-bold'}>{lecturer.kode_dosen}</td>
      <th scope="row" className={columnClass + ' min-w-40 break-words font-bold leading-snug'}>{lecturer.nama_lengkap}</th>
      <td className={columnClass}>
        <p className="font-semibold tabular-nums">{lecturer.terpakai} terpakai</p>
        {lecturer.beban && <p className="mt-1 text-[11px] leading-relaxed text-muted">{lecturer.beban.warisan} warisan · {lecturer.beban.manual} manual · {lecturer.beban.reservasi} reservasi</p>}
      </td>
      <td className={columnClass}>
        <form id={formId} onSubmit={(event) => {
          event.preventDefault();
          if (canSave && !saving.current) {
            if (conflict) setConfirm(true);
            else save();
          }
        }}>
          <label className="inline-flex w-32 items-center rounded-lg border border-line bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
            <input type="number" min="0" max="2147483647" step="1" value={value} placeholder="Isi batas"
              aria-label={'Batas kuota ' + lecturer.nama_lengkap} disabled={mutation.isPending}
              className="h-8 min-w-0 flex-1 rounded-lg px-2.5 text-xs tabular-nums outline-none placeholder:text-muted"
              onChange={(event) => {
                const next = event.target.value;
                onDraftChange(next === String(saved ?? '') ? null : next);
                mutation.reset();
              }} />
            <span className="border-l border-line px-2 text-xs text-muted" aria-hidden="true">{settings.unit}</span>
          </label>
          {mutation.isError && <p role="alert" className="mt-2 text-xs text-danger">
            {settings.errorMessage(mutation.error, 'Kuota gagal disimpan.')}
          </p>}
          {mutation.isSuccess && <p role="status" className="mt-2 text-xs text-emerald-700">Kuota tersimpan.</p>}
        </form>
        <ConfirmDialog open={confirm} title="Ganti cakupan kuota?" variant="warning"
          description={conflict === 'GABUNGAN'
            ? 'Menyimpan batas ini akan mengganti kuota gabungan dosen pada periode ini.'
            : 'Menyimpan kuota gabungan akan mengganti kuota khusus tahap dosen pada periode ini.'}
          confirmLabel="Simpan kuota" onClose={() => setConfirm(false)} onConfirm={save} />
      </td>
      <td className={columnClass + ' text-center font-semibold tabular-nums'}>{conflict ? '—' : lecturer.sisa}</td>
      <td className={columnClass + ' text-right'}>
        <div className="inline-flex items-center justify-end gap-1.5">
          <button form={formId} type="submit" disabled={!canSave || mutation.isPending} className={quotaButton}>
            {mutation.isPending ? 'Menyimpan…' : 'Simpan'}
          </button>
          {detailTo && <Link to={detailTo} onClick={onOpenDetail}
            className="inline-grid size-9 shrink-0 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/40"
            title={detailLabel} aria-label={detailLabel}>
            <IconEye aria-hidden="true" />
          </Link>}
        </div>
      </td>
    </tr>
  );
}

export default function LecturerQuotaTable({ query, periodId, scope, drafts, setDraft, detailPath, onOpenDetail, onPageChange, searched, settings }) {
  const titleId = settings.id + '-quota-list';
  return (
    <section aria-labelledby={titleId} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-base font-bold text-ink">Daftar dosen</h2>
        {query.data && <p className="text-xs text-secondary">{query.data.pagination.total} dosen</p>}
      </div>
      <div className="overflow-hidden rounded-[18px] border border-slate-900/[0.08] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-left text-xs text-ink" aria-busy={query.isFetching}>
            <thead className="border-b border-slate-900/[0.06] bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-secondary">
              <tr>
                <th scope="col" className={columnClass + ' min-w-32'}>Kode dosen</th>
                <th scope="col" className={columnClass + ' w-1/4'}>Nama dosen</th>
                <th scope="col" className={columnClass + ' min-w-40'}>Pemakaian</th>
                <th scope="col" className={columnClass + ' w-40'}>{settings.limitLabel} {scope === 'GABUNGAN' ? 'gabungan' : scope}</th>
                <th scope="col" className={columnClass + ' w-16 text-center'}>Sisa</th>
                <th scope="col" className={columnClass + ' w-40 text-right'}>Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.05]">
              {query.isPending && <TableSkeletonRows columns={6} />}
              {query.isError && <tr><td colSpan={6} className="px-4 py-10">
                <ContentState title={settings.getReadErrorTitle?.(query.error, scope) ?? 'Daftar dosen gagal dimuat'} error
                  description={settings.errorMessage(query.error, 'Gagal memuat kuota.')}
                  onAction={query.refetch} busy={query.isFetching} />
              </td></tr>}
              {query.isSuccess && (query.data.items.length ? query.data.items.map((lecturer) =>
                <QuotaRow key={lecturer.id} lecturer={lecturer} periodId={periodId} scope={scope} draft={drafts[lecturer.id]}
                  onDraftChange={(value) => setDraft(lecturer.id, value)} onOpenDetail={onOpenDetail}
                  detailTo={detailPath?.(lecturer.id)} settings={settings} />) : <tr><td colSpan={6} className="px-4 py-10">
                <ContentState title={searched ? 'Dosen tidak ditemukan' : settings.emptyTitle}
                  description={searched ? 'Coba cari dengan nama atau kode dosen lain.' : undefined} />
              </td></tr>)}
            </tbody>
          </table>
        </div>
        {query.isSuccess && <div className="border-t border-line px-4">
          <AdminPagination pagination={query.data.pagination} onPageChange={onPageChange} unit="dosen" loading={query.isFetching} />
        </div>}
      </div>
    </section>
  );
}
