import { useEffect, useState } from 'react';
import { MAX_GUIDANCE_SEARCH_CHARS } from '../utils/bimbinganLimits.js';

const SEARCH_DELAY_MS = 350;
const initialFilters = { page: 1, status_bimbingan: '', jenis_bimbingan: '', q: '' };

export default function useBimbinganFilters() {
  const [filters, setFilters] = useState(initialFilters);
  const [search, setSearch] = useState('');
  const keyword = search.trim();

  useEffect(() => {
    if (keyword === filters.q) return undefined;
    const timer = setTimeout(() => {
      setFilters((previous) => ({ ...previous, q: keyword, page: 1 }));
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [keyword, filters.q]);

  function setFilter(field, value) {
    setFilters((previous) => ({ ...previous, [field]: value, page: 1 }));
  }

  function resetFilters() {
    setSearch('');
    setFilters(initialFilters);
  }

  return {
    filters,
    search,
    setSearch: (value) => setSearch(value.slice(0, MAX_GUIDANCE_SEARCH_CHARS)),
    statusFilter: filters.status_bimbingan,
    setStatusFilter: (value) => setFilter('status_bimbingan', value),
    jenisFilter: filters.jenis_bimbingan,
    setJenisFilter: (value) => setFilter('jenis_bimbingan', value),
    setPage: (page) => setFilters((previous) => ({ ...previous, page })),
    hasActiveFilter: Boolean(keyword || filters.status_bimbingan || filters.jenis_bimbingan),
    resetFilters,
  };
}
