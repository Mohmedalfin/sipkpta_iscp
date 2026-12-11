import { useQuery } from '@tanstack/react-query';
import { fetchMyDataDiri } from '../services/dataDiri.js';

export const STUDENT_PERSONAL_DATA_KEY = ['student-personal-data'];

export default function useStudentPersonalData({ enabled = true } = {}) {
  return useQuery({
    queryKey: STUDENT_PERSONAL_DATA_KEY,
    enabled,
    queryFn: ({ signal }) => fetchMyDataDiri({ signal }),
  });
}
