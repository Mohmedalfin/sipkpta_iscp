import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchSupervisorCompletionList } from '../../../services/penyelesaianPembimbing.js';
import { SUPERVISOR_COMPLETION_QUERY } from '../../../services/realtimeQueries.js';
import CompletionBulkDialog from './CompletionBulkDialog.jsx';
import CompletionDetail from './CompletionDetail.jsx';
import CompletionTable from './CompletionTable.jsx';
import CompletionToolbar from './CompletionToolbar.jsx';
import CompletionSummary, { COMPLETION_STATUS } from './CompletionSummary.jsx';

const emptyFilters = { search: '', status: '', periode_id: '', page: 1 };
const pageSize = 15;

export default function StageCompletionWorkspace({ stage }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [checked, setChecked] = useState([]);
  const [detailId, setDetailId] = useState(null);
  const [bulkIds, setBulkIds] = useState(null);
  const { search, status, periode_id, page } = filters;
  const params = { search, page, limit: pageSize, status: status || undefined, periode_id: periode_id || undefined };
  const list = useQuery({
    queryKey: [SUPERVISOR_COMPLETION_QUERY.list, stage, params],
    queryFn: ({ signal }) => fetchSupervisorCompletionList(stage, params, signal),
    placeholderData: keepPreviousData,
  });
  const eligibleIds = list.isPlaceholderData ? [] : (list.data?.items ?? [])
    .filter((item) => item.is_eligible).map((item) => item.pengajuan_id);
  const eligible = new Set(eligibleIds);
  const selection = new Set(checked.filter((id) => eligible.has(id)));
  const configurationStatus = stage === 'KP' ? 'KONFIGURASI_BELUM_LENGKAP' : 'KONFIGURASI_BELUM_SIAP';
  const statuses = ['SIAP_ACC', 'BELUM_MEMENUHI', 'SUDAH_ACC', configurationStatus]
    .map((key) => [key, COMPLETION_STATUS[key]]);
  const lastPage = list.isSuccess && !list.isPlaceholderData
    ? Math.max(1, list.data.pagination.total_pages) : page;

  useEffect(() => {
    if (page <= lastPage) return;
    setChecked([]);
    setFilters((current) => current.page === page ? { ...current, page: lastPage } : current);
  }, [page, lastPage]);

  function updateFilters(update) {
    setChecked([]);
    setFilters((current) => ({ ...current, page: 1, ...update }));
  }

  function select(id, value) {
    if (!eligible.has(id)) return;
    setChecked((current) => value ? [...new Set([...current, id])] : current.filter((item) => item !== id));
  }

  const reset = () => updateFilters(emptyFilters);
  return (
    <>
      <CompletionSummary statuses={statuses} summary={list.data?.summary} status={status}
        onStatus={(nextStatus) => updateFilters({ status: nextStatus })} />
      <CompletionToolbar statuses={statuses} filters={filters} periods={list.data?.periods ?? []} onFilter={updateFilters} onReset={reset}
        onRefresh={() => list.refetch({ cancelRefetch: false })} refreshing={list.isFetching}
        selectedCount={list.isError ? 0 : selection.size} onBulk={() => setBulkIds([...selection])} />
      <CompletionTable stage={stage} query={list} selection={selection} eligibleIds={eligibleIds}
        onSelect={select} onSelectPage={(value) => setChecked(value ? eligibleIds : [])}
        onDetail={setDetailId} onPage={(nextPage) => updateFilters({ page: nextPage })}
        onReset={reset} hasFilters={Boolean(search || status || periode_id)} />
      {detailId && <CompletionDetail key={detailId} stage={stage} id={detailId} onClose={() => setDetailId(null)} />}
      {bulkIds && <CompletionBulkDialog stage={stage} ids={bulkIds} blocked={list.isFetching || list.isError}
        changed={bulkIds.some((id) => !eligible.has(id))} onClose={() => setBulkIds(null)}
        onSuccess={() => { setBulkIds(null); setChecked([]); }} />}
    </>
  );
}
