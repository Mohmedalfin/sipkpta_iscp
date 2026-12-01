import { useQuery } from '@tanstack/react-query';
import { fetchMyDataDiri } from '../services/dataDiri.js';

export const STUDENT_PERSONAL_DATA_KEY = ['student-personal-data'];

export default function useStudentPersonalData() {
  return useQuery({
    queryKey: STUDENT_PERSONAL_DATA_KEY,
    queryFn: ({ signal }) => fetchMyDataDiri({ signal }),
  });
}
