import { useLayoutEffect, useRef, useState } from 'react';
import { useIsMutating, useQuery } from '@tanstack/react-query';
import { useOutlet, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { ContentStatePanel } from '../common/ContentState.jsx';
import CustomSelect from '../common/CustomSelect.jsx';
import { IconInformationCircle } from '../common/Icons.jsx';
import AssignmentListSearch from './AssignmentListSearch.jsx';
import LecturerQuotaTable from './LecturerQuotaTable.jsx';
import { readKaprodiWorkspaceStage } from '../../services/academicStage.js';
import { fetchQuotaPeriods } from '../../services/kaprodiFinalisasiKp.js';

const getScroller = () => document.getElementById('main-content');

function QuotaFilters({ periods, periodId, scope, stage, q, disabled, onFilterChange, settings }) {
  const periodOptions = [
    { value: '', label: 'Pilih periode', disabled: true },
    ...periods.map((period) => ({ value: String(period.id), label: period.tahun_ajaran + ' · ' + period.semester })),
  ];
  const searchId = settings.id + '-quota-search';
  const scopeOptions = [
    { value: '', label: 'Pilih cakupan', disabled: true },
    { value: stage, label: 'Khusus ' + stage },
    { value: 'GABUNGAN', label: 'Gabungan KP, ISCP, dan TA' },
  ];

  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 sm:p-5">
      <fieldset disabled={disabled} className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="min-w-0 space-y-1.5">
          <label htmlFor="quota-period" className="block text-xs font-semibold text-secondary">Periode akademik</label>
          <CustomSelect id="quota-period" value={String(periodId)} options={periodOptions} disabled={disabled}
            onChange={(periode) => onFilterChange({ periode })} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <label htmlFor="quota-scope" className="block text-xs font-semibold text-secondary">Cakupan kuota</label>
          <CustomSelect id="quota-scope" value={scope} options={scopeOptions} searchable={false} disabled={disabled}
            onChange={(cakupan) => onFilterChange({ cakupan })} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <label htmlFor={searchId} className="block text-xs font-semibold text-secondary">Cari dosen</label>
          <AssignmentListSearch key={q} id={searchId} value={q} label="Cari dosen"
            placeholder="Nama atau kode dosen…" onSearch={(value) => onFilterChange({ q: value })} />
        </div>
      </fieldset>
      <p className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-xs text-secondary">
        <IconInformationCircle className="size-4 shrink-0" aria-hidden="true" />
        {settings.scopeNote(scope)}
      </p>
    </div>
  );
}

function QuotaList({ draftsByContext, setDraftsByContext, scroll, settings }) {
  const [params, setParams] = useSearchParams();
  const [discard, setDiscard] = useState(null);
  const restoring = useRef(true);
  const stage = readKaprodiWorkspaceStage(params.get('tahap'));
  const scope = params.get('cakupan') === 'GABUNGAN' ? 'GABUNGAN' : stage;
  const q = (params.get('q') ?? '').slice(0, 100).trim();
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 143165577 ? requestedPage : 1;
  const periods = useQuery({
    queryKey: ['kaprodi-quota-periods'],
    queryFn: ({ signal }) => fetchQuotaPeriods(signal),
  });
  const rows = periods.data ?? [];
  const period = rows.find((item) => String(item.id) === params.get('periode'))
    ?? rows.find((item) => item.status_periode === 'AKTIF') ?? rows[0];
  const periodId = period?.id;
  const contextKey = periodId + ':' + scope;
  const drafts = draftsByContext[contextKey] ?? {};
  const saving = useIsMutating({ mutationKey: ['save-lecturer-quota', settings.kind] }) > 0;
  const quotas = useQuery({
    queryKey: ['kaprodi-lecturer-quotas', settings.kind, periodId, scope, { q, page }],
    queryFn: ({ signal }) => settings.fetchQuotas(periodId, { cakupan: scope, q, page }, signal),
    enabled: Boolean(periodId),
    ...settings.queryOptions?.(scope),
  });

  useLayoutEffect(() => {
    if (!quotas.isSuccess || !restoring.current) return;
    restoring.current = false;
    const scroller = getScroller();
    if (scroller) scroller.scrollTop = scroll.current;
  }, [quotas.isSuccess, scroll]);

  function setDraft(lecturerId, value) {
    setDraftsByContext((previous) => {
      const next = { ...previous[contextKey] };
      if (value === null) delete next[lecturerId];
      else next[lecturerId] = value;
      return { ...previous, [contextKey]: next };
    });
  }

  function updateParams(changes) {
    const next = new URLSearchParams({ tahap: stage, cakupan: scope, q, page: String(page) });
    if (periodId) next.set('periode', String(periodId));
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    setParams(next, { replace: true });
  }

  function changeFilter(changes) {
    if ((changes.periode && changes.periode !== String(periodId) || changes.cakupan && changes.cakupan !== scope)
      && Object.keys(drafts).length) setDiscard(changes);
    else updateParams({ ...changes, page: '1' });
  }

  function detailPath(lecturerId) {
    const context = new URLSearchParams({ tahap: stage, periode: String(periodId), cakupan: scope, q, page: String(page) });
    return settings.detailBase + '/' + lecturerId + '?' + context;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 2xl:max-w-screen-2xl">
      <header>
        <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{settings.title}</h1>
        <p className="mt-1 text-sm text-secondary">{settings.description}</p>
      </header>
      {periods.isPending ? <p role="status" className="text-sm text-secondary">Memuat periode akademik…</p>
        : periods.isError ? <ContentStatePanel title="Periode akademik gagal dimuat" error
          description={settings.errorMessage(periods.error, 'Gagal memuat periode.')} onAction={periods.refetch} />
          : !periodId ? <ContentStatePanel title="Periode akademik belum tersedia" />
            : <>
              <QuotaFilters periods={rows} periodId={periodId} scope={scope} stage={stage} q={q}
                disabled={saving} onFilterChange={changeFilter} settings={settings} />
              <LecturerQuotaTable query={quotas} periodId={periodId} scope={scope} drafts={drafts}
                settings={settings} setDraft={setDraft} searched={Boolean(q)} detailPath={settings.detailBase && detailPath}
                onOpenDetail={() => { scroll.current = getScroller()?.scrollTop ?? 0; }}
                onPageChange={(next) => updateParams({ page: String(next) })} />
            </>}
      <ConfirmDialog open={Boolean(discard)} title="Buang draf kuota?" variant="warning"
        description="Perubahan kuota yang belum disimpan pada periode dan cakupan ini akan dibuang."
        confirmLabel="Buang dan lanjutkan" onClose={() => setDiscard(null)} onConfirm={() => {
          setDraftsByContext((previous) => ({ ...previous, [contextKey]: {} }));
          updateParams({ ...discard, page: '1' });
          setDiscard(null);
        }} />
    </div>
  );
}

export default function LecturerQuotaPage({ settings }) {
  const [draftsByContext, setDraftsByContext] = useState({});
  const scroll = useRef(0);
  const detail = useOutlet();
  return detail ?? <QuotaList draftsByContext={draftsByContext} setDraftsByContext={setDraftsByContext}
    scroll={scroll} settings={settings} />;
}
