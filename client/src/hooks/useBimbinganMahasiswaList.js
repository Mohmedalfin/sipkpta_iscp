import { useAcademicStage } from '../context/AcademicStageContext.jsx';
import useBimbinganFilters from './useBimbinganFilters.js';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bimbinganErrorMessage, fetchBimbinganList } from '../services/bimbinganMahasiswa.js';
import { BIMBINGAN_QUERY } from '../services/realtimeQueries.js';

const LIMIT = 15;
const emptyPagination = { page: 1, limit: LIMIT, total: 0, total_pages: 1 };

export default function useBimbinganMahasiswaList(pengajuanId) {
  const stage = useAcademicStage();
  const { filters, ...filterControls } = useBimbinganFilters();

  const query = useQuery({
    queryKey: [BIMBINGAN_QUERY.list, pengajuanId, filters, stage],
    enabled: Boolean(pengajuanId),
    queryFn: ({ signal }) => fetchBimbinganList(pengajuanId, { ...filters, limit: LIMIT }, { signal, stage }),
    placeholderData: (previous, query) => query?.queryKey[1] === pengajuanId && query.queryKey[3] === stage ? previous : undefined,
  });

  const [lastProgress, setLastProgress] = useState();
  const currentProgress = query.data?.progres;
  const hasCurrentData = query.data !== undefined && !query.isPlaceholderData;
  useEffect(() => {
    if (hasCurrentData) setLastProgress(currentProgress ?? null);
  }, [hasCurrentData, currentProgress]);

  const error = query.error ? bimbinganErrorMessage(query.error, 'Gagal memuat daftar catatan bimbingan.', stage) : '';

  return {
    initialLoading: query.isPending && lastProgress === undefined,
    loading: query.isPending || query.isPlaceholderData,
    refreshing: query.isFetching,
    error: query.data === undefined ? error : '',
    refreshError: query.isRefetchError ? error : '',
    items: query.data?.items ?? [],
    progres: hasCurrentData ? currentProgress ?? null : lastProgress,
    pagination: query.data?.pagination ?? emptyPagination,
    ...filterControls,
    reload: () => query.refetch({ cancelRefetch: false }),
  };
}
