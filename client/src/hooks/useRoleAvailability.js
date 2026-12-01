import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import { getCurrentUser } from '../services/auth.js';

export default function useRoleAvailability() {
  const { session } = useAuth();
  const user = session?.user;
  const query = useQuery({
    queryKey: ['auth-role-availability', user?.id, user?.activeRole],
    queryFn: getCurrentUser,
    enabled: Boolean(user?.roles.includes('REVIEWER')),
    staleTime: 0,
    refetchInterval: 30000,
    retry: 1,
  });
  const availability = query.data?.roleAvailability ?? user?.roleAvailability ?? {};
  return {
    ...availability,
    REVIEWER: query.isError || !availability.REVIEWER
      ? { enabled: false, message: 'Status jadwal review belum tersedia.' }
      : availability.REVIEWER,
  };
}
