import { useCallback, useEffect, useState } from 'react';
import { listSettings, settingsError } from '../services/academicSettings.js';

export function useAcademicSettingsList(resource, params = {}, { enabled = true } = {}) {
  const [result, setResult] = useState({ data: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadedKey, setLoadedKey] = useState(null);
  const [revision, setRevision] = useState(0);
  const query = JSON.stringify(params);
  const requestKey = `${resource}:${query}`;
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    listSettings(resource, JSON.parse(query), { signal: controller.signal })
      .then((value) => {
        if (!active) return;
        setLoadedKey(requestKey);
        setResult(
          Array.isArray(value)
            ? { data: value, pagination: null }
            : { data: value.data || value.items || [], pagination: value.pagination || null }
        );
      })
      .catch((reason) => { if (active) setError(settingsError(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [resource, query, requestKey, revision, enabled]);

  if (!enabled) return { data: [], pagination: null, loading: false, refreshing: false, error: '', refresh };
  return { ...result, loading: loading && loadedKey !== requestKey, refreshing: loading, error, refresh };
}
