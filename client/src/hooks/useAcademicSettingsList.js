import { useQuery } from '@tanstack/react-query';
import { useRealtimeChanges } from '../context/ServerDataProvider.jsx';
import { academicSettingsChange, academicSettingsKey } from '../services/academicSettingsQueries.js';
import { getAvailability, listSettings, settingsError } from '../services/academicSettings.js';

const emptyList = { data: [], pagination: null };

function normalizeSettingsList(value) {
  return Array.isArray(value) ? { data: value, pagination: null }
    : { data: value?.data || value?.items || [], pagination: value?.pagination || null };
}

export function useAcademicSettingsList(resource, params = {}, { enabled = true } = {}) {
  const query = useQuery({
    queryKey: academicSettingsKey(resource, params),
    queryFn: async ({ queryKey: [, , filters], signal }) => normalizeSettingsList(await listSettings(resource, filters, { signal })),
    enabled,
    refetchOnWindowFocus: false,
  });

  return {
    ...(query.data ?? emptyList),
    hasData: query.data !== undefined,
    loading: query.isLoading,
    refreshing: query.isFetching,
    error: query.error ? settingsError(query.error) : '',
    refresh: query.refetch,
  };
}

export function useAcademicScheduleAvailability(stage, process, enabled) {
  const query = useQuery({
    queryKey: academicSettingsKey('availability', { stage, process }),
    queryFn: ({ signal }) => getAvailability(stage, process, { signal }),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  return {
    data: query.data,
    loading: query.isLoading,
    error: query.error ? settingsError(query.error) : '',
  };
}

export function useAcademicSettingsChange() {
  const enqueue = useRealtimeChanges();
  return (resource, row) => enqueue?.(academicSettingsChange(resource, row));
}
