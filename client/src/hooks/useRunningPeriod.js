import { useQuery } from '@tanstack/react-query';
import { fetchRunningPeriod } from '../services/academicSettings.js';

/** Periode akademik berjalan yang ditetapkan Admin Prodi; `data` bernilai null bila tidak ada. */
export default function useRunningPeriod() {
  return useQuery({
    queryKey: ['running-academic-period'],
    queryFn: ({ signal }) => fetchRunningPeriod(signal),
    staleTime: 5 * 60_000,
  });
}
