import PageTitle from '../common/PageTitle.jsx';
import { useLayoutEffect, useRef, useState } from 'react';
import { useIsMutating, useQuery } from '@tanstack/react-query';
import { useOutlet, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { ContentStatePanel } from '../common/ContentState.jsx';
import LecturerAssignmentFilters from './LecturerAssignmentFilters.jsx';
import LecturerQuotaTable from './LecturerQuotaTable.jsx';
import { readKaprodiWorkspaceStage } from '../../services/academicStage.js';
import { fetchQuotaPeriods } from '../../services/kaprodiFinalisasiKp.js';

const getScroller = () => document.getElementById('main-content');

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
        <PageTitle>{settings.title}</PageTitle>
        <p className="mt-1 text-sm text-secondary">{settings.description}</p>
      </header>
      {periods.isPending ? <p role="status" className="text-sm text-secondary">Memuat periode akademik…</p>
        : periods.isError ? <ContentStatePanel title="Periode akademik gagal dimuat" error
          description={settings.errorMessage(periods.error, 'Gagal memuat periode.')} onAction={periods.refetch} />
          : !periodId ? <ContentStatePanel title="Periode akademik belum tersedia" />
            : <>
              <LecturerAssignmentFilters periods={rows} periodId={periodId} scope={scope} stages={[stage]} q={q}
                disabled={saving} onFilterChange={changeFilter} id={settings.id + '-quota'}
                scopeLabel="Cakupan kuota" scopeNote={settings.scopeNote(scope)} />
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
