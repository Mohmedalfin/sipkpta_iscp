import { useAcademicStage } from '../context/AcademicStageContext.jsx';
import useBimbinganFilters from './useBimbinganFilters.js';
import { useQuery } from '@tanstack/react-query';
import {
  bimbinganSupervisorErrorMessage,
  fetchSupervisorBimbinganList,
  fetchSupervisorBimbinganSummary,
} from '../services/bimbinganPembimbing.js';
import { BIMBINGAN_SUPERVISOR_QUERY } from '../services/realtimeQueries.js';
import { isBimbinganInScope } from '../utils/bimbinganSelection.js';

const LIMIT = 10;
const emptyPagination = { page: 1, limit: LIMIT, total: 0, total_pages: 1 };
const polling = { refetchInterval: 120000, refetchIntervalInBackground: false };
const emptyCounts = { menunggu: 0, tervalidasi: 0, perbaikan: 0, ditolak: 0, total: 0 };

export default function useBimbinganPembimbingList(scope) {
  const stage = useAcademicStage();
  const { filters, ...filterControls } = useBimbinganFilters();

  const params = { ...filters, ...scope?.params, limit: LIMIT };
  const listKey = [BIMBINGAN_SUPERVISOR_QUERY.list, params, stage];
  if (scope) listKey.push(scope.applicationIds);
  const summaryKey = [BIMBINGAN_SUPERVISOR_QUERY.summary, stage];
  const list = useQuery({
    ...polling,
    queryKey: listKey,
    queryFn: ({ signal }) => fetchSupervisorBimbinganList(params, { signal, stage }),
  });
  const summary = useQuery({
    ...polling,
    enabled: !scope,
    queryKey: summaryKey,
    queryFn: ({ signal }) => fetchSupervisorBimbinganSummary({ signal, stage }),
  });

  const error = list.isRefetchError ? list.error : (!scope && summary.error);
  const items = list.data?.items ?? [];
  const scopedItems = scope
    ? items.filter((item) => scope.applications.has(item.pengajuan_id)).map((item) => ({
        ...item,
        boleh_validasi: item.boleh_validasi !== false && isBimbinganInScope(item, scope.applications),
      }))
    : items;

  return {
    items: scopedItems,
    pagination: list.data?.pagination ?? emptyPagination,
    counts: summary.data ?? emptyCounts,
    loading: list.isPending,
    summaryLoading: summary.isPending,
    summaryUnavailable: summary.isLoadingError,
    refreshing: list.isFetching || (!scope && summary.isFetching),
    error: error ? bimbinganSupervisorErrorMessage(error) : '',
    tableError: list.isLoadingError ? bimbinganSupervisorErrorMessage(list.error) : '',
    filters,
    ...filterControls,
    reload: () => Promise.all([
      list.refetch({ cancelRefetch: false }),
      scope ? scope.reloadContext() : summary.refetch({ cancelRefetch: false }),
    ]),
  };
}
