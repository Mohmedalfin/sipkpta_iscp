import { refreshQueries } from '../utils/refreshQueries.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchKaprodiFinalisasiKpList,
  kaprodiFinalisasiKpErrorMessage,
} from '../services/kaprodiFinalisasiKp.js';

/**
 * Custom hook untuk manajemen data antrean finalisasi & penetapan pembimbing KP/ISCP oleh Kaprodi
 * Menyediakan state pencarian ter-debounce, filter, pagination, metrik KPI, dan integrasi React Query.
 *
 * @param {'KP'|'ISCP'} [stage='KP'] - Tahap akademik aktif
 */
export default function useKaprodiFinalisasiKpList(stage = 'KP', { periode, pengajuan_id } = {}) {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({
    page: 1,
    limit: 15,
    q: '',
    status_finalisasi: '',
    sort: 'baru',
  });

  // Reset state saat tahap berganti
  useEffect(() => {
    setSearch('');
    setQuery({
      page: 1,
      limit: 15,
      q: '',
      status_finalisasi: '',
      sort: 'baru',
    });
  }, [stage]);

  // Debounce input pencarian (350ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((prev) => ({
        ...prev,
        page: 1,
        q: search.trim(),
      }));
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // Query parameter yang bersih untuk request list
  const activeParams = useMemo(() => {
    const p = {
      page: query.page,
      limit: query.limit,
      sort: query.sort,
      tahap: stage,
    };
    if (query.q) p.q = query.q;
    if (query.status_finalisasi) p.status_finalisasi = query.status_finalisasi;
    if (periode) p.periode = periode;
    if (pengajuan_id) p.pengajuan_id = pengajuan_id;
    return p;
  }, [query, stage, periode, pengajuan_id]);

  const summaryParams = useMemo(() => ({
    page: 1,
    limit: 1,
    tahap: stage,
  }), [stage]);

  // React Query antrean utama dengan pagination
  const listQuery = useQuery({
    queryKey: ['kaprodi-finalisasi-kp-list', stage, activeParams],
    queryFn: ({ signal }) => fetchKaprodiFinalisasiKpList(activeParams, { signal }),
    placeholderData: keepPreviousData,
    refetchInterval: 120000,
    refetchIntervalInBackground: false,
  });

  // React Query untuk kalkulasi ringkasan metrik KPI global (tanpa filter status)
  const summaryQuery = useQuery({
    queryKey: ['kaprodi-finalisasi-kp-summary', stage],
    queryFn: ({ signal }) => fetchKaprodiFinalisasiKpList(summaryParams, { signal }),
    refetchInterval: 120000,
    refetchIntervalInBackground: false,
  });

  // Hitung metrik KPI ringkasan
  const counts = useMemo(() => {
    const summary = summaryQuery.data?.summary;
    const allItems = summaryQuery.data?.items || [];
    const total = summaryQuery.data?.pagination?.total ?? allItems.length;

    if (summary) {
      return {
        belumSiap: summary.BELUM_SIAP ?? 0,
        siapDitetapkan: summary.SIAP_DITETAPKAN ?? 0,
        siapDiwariskan: summary.SIAP_DIWARISKAN ?? 0,
        perluPenetapan: summary.PERLU_PENETAPAN_MANUAL ?? 0,
        sudahDitetapkan: summary.SUDAH_DITETAPKAN ?? 0,
        total,
      };
    }

    const belumSiap = allItems.filter((i) => i.status_finalisasi === 'BELUM_SIAP').length;
    const siapDitetapkan = allItems.filter((i) => i.status_finalisasi === 'SIAP_DITETAPKAN').length;
    const siapDiwariskan = allItems.filter((i) => i.status_finalisasi === 'SIAP_DIWARISKAN').length;
    const perluPenetapan = allItems.filter((i) => i.status_finalisasi === 'PERLU_PENETAPAN_MANUAL').length;
    const sudahDitetapkan = allItems.filter((i) => i.status_finalisasi === 'SUDAH_DITETAPKAN').length;

    return {
      belumSiap,
      siapDitetapkan,
      siapDiwariskan,
      perluPenetapan,
      sudahDitetapkan,
      total,
    };
  }, [summaryQuery.data]);

  // Pesan error terformat
  const errorMessage = useMemo(() => {
    if (!listQuery.error) return '';
    return kaprodiFinalisasiKpErrorMessage(listQuery.error);
  }, [listQuery.error]);

  // Handler perubahan halaman
  const setPage = useCallback((newPage) => {
    setQuery((prev) => ({ ...prev, page: newPage }));
  }, []);

  // Handler filter status finalisasi
  const setStatusFinalisasi = useCallback((status) => {
    setQuery((prev) => ({
      ...prev,
      page: 1,
      status_finalisasi: status,
    }));
  }, []);

  // Handler pengurutan
  const setSort = useCallback((sortOrder) => {
    setQuery((prev) => ({
      ...prev,
      page: 1,
      sort: sortOrder,
    }));
  }, []);

  // Handler reset seluruh filter
  const resetFilters = useCallback(() => {
    setSearch('');
    setQuery({
      page: 1,
      limit: 15,
      q: '',
      status_finalisasi: '',
      sort: 'baru',
    });
  }, []);

  // Reload cache query
  const reload = useCallback(() => {
    return refreshQueries(queryClient, ['kaprodi-finalisasi-kp-list', 'kaprodi-finalisasi-kp-summary']);
  }, [queryClient]);

  const items = listQuery.data?.items || [];
  const pagination = listQuery.data?.pagination || {
    page: query.page,
    limit: query.limit,
    total: 0,
    total_pages: 1,
  };

  return {
    items,
    pagination,
    refreshing: listQuery.isFetching || summaryQuery.isFetching,
    loading: listQuery.isPending || listQuery.isPlaceholderData,
    error: errorMessage,
    search,
    setSearch,
    query,
    counts,
    setPage,
    setStatusFinalisasi,
    setSort,
    resetFilters,
    reload,
  };
}
