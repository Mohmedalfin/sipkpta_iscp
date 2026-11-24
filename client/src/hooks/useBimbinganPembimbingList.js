import { useAcademicStage } from '../context/AcademicStageContext.jsx';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  bimbinganSupervisorErrorMessage,
  fetchSupervisorBimbinganList,
  fetchSupervisorBimbinganSummary,
} from '../services/bimbinganPembimbing.js';
import { BIMBINGAN_SUPERVISOR_QUERY } from '../services/realtimeQueries.js';
import { refreshQueries } from '../utils/refreshQueries.js';

const LIMIT = 10;
const initialFilters = { page: 1, limit: LIMIT, q: '', status_bimbingan: '', jenis_bimbingan: '' };
const emptyPagination = { page: 1, limit: LIMIT, total: 0, total_pages: 1 };
const polling = { refetchInterval: 120000, refetchIntervalInBackground: false };
const emptyCounts = { menunggu: 0, tervalidasi: 0, perbaikan: 0, ditolak: 0, total: 0 };

export default function useBimbinganPembimbingList() {
  const stage = useAcademicStage();
  const client = useQueryClient();
  const [filters, setFilters] = useState(initialFilters);
  const [search, setSearch] = useState('');
  const keyword = search.trim();

  useEffect(() => {
    if (keyword === filters.q) return undefined;
    const timer = setTimeout(() => {
      setFilters((previous) => ({ ...previous, q: keyword, page: 1 }));
    }, 350);
    return () => clearTimeout(timer);
  }, [keyword, filters.q]);

  const list = useQuery({
    ...polling,
    queryKey: [BIMBINGAN_SUPERVISOR_QUERY.list, filters, stage],
    queryFn: ({ signal }) => fetchSupervisorBimbinganList(filters, { signal, stage }),
  });
  const summary = useQuery({
    ...polling,
    queryKey: [BIMBINGAN_SUPERVISOR_QUERY.summary, stage],
    queryFn: ({ signal }) => fetchSupervisorBimbinganSummary({ signal, stage }),
  });

  const setFilter = (field, value) => {
    setFilters((previous) => ({ ...previous, [field]: value, page: 1 }));
  };
  const resetFilters = () => {
    setSearch('');
    setFilters(initialFilters);
  };
  const error = list.error || summary.error;

  return {
    items: list.data?.items ?? [],
    pagination: list.data?.pagination ?? emptyPagination,
    counts: summary.data ?? emptyCounts,
    loading: list.isPending,
    summaryLoading: !summary.data,
    refreshing: list.isFetching || summary.isFetching,
    error: error ? bimbinganSupervisorErrorMessage(error) : '',
    tableError: list.error ? bimbinganSupervisorErrorMessage(list.error) : '',
    search,
    setSearch: (value) => setSearch(value.slice(0, 100)),
    statusFilter: filters.status_bimbingan,
    setStatusFilter: (value) => setFilter('status_bimbingan', value),
    jenisFilter: filters.jenis_bimbingan,
    setJenisFilter: (value) => setFilter('jenis_bimbingan', value),
    setPage: (page) => setFilters((previous) => ({ ...previous, page })),
    hasActiveFilter: Boolean(keyword || filters.status_bimbingan || filters.jenis_bimbingan),
    resetFilters,
    reload: () => refreshQueries(client, [BIMBINGAN_SUPERVISOR_QUERY.list, BIMBINGAN_SUPERVISOR_QUERY.summary]),
  };
}
