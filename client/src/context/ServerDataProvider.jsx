import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from './AuthContext.jsx';
import { ACADEMIC_SETTINGS_UPDATED } from '../services/academicSettingsQueries.js';
import { connectRealtime } from '../services/realtime.js';
import { isRealtimeQuery, shouldSyncOnInitialRealtimeConnection } from '../services/realtimeQueries.js';
import { checkServer } from '../services/api.js';
import { isServerDown } from '../services/serverStatus.js';

const RealtimeChangesContext = createContext(null);

export function useRealtimeChanges() {
  return useContext(RealtimeChangesContext);
}

function ScopedDataProvider({ user, children }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: {
    staleTime: 30000, gcTime: 300000, retry: 1, refetchOnWindowFocus: true,
  } } }));
  const enqueueRef = useRef(null);
  const enqueue = useCallback((event) => enqueueRef.current?.(event), []);
  useEffect(() => {
    if (!['MAHASISWA', 'ADMIN_PRODI', 'KAPRODI', 'REVIEWER', 'PEMBIMBING'].includes(user?.activeRole)) return undefined;
    const controller = new AbortController();
    const changed = new Map();
    let refreshAll = false;
    let initialSync = false;
    let connected = false;
    let timer;
    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      if (document.visibilityState === 'hidden') return;
      const events = [...changed.values()];
      const all = refreshAll;
      const firstConnection = initialSync;
      changed.clear();
      refreshAll = false;
      initialSync = false;
      // Cancel stale in-flight reads, then refetch only observed queries.
      // The initial handshake has no missed events for reads already loading their first result.
      const filters = {
        predicate: (query) => firstConnection
          ? shouldSyncOnInitialRealtimeConnection(query, events)
          : isRealtimeQuery(query.queryKey, all ? null : events, query.state.data),
      };
      void client.cancelQueries(filters).then(() => {
        if (!controller.signal.aborted) return client.invalidateQueries(filters);
      });
    };
    const schedule = () => { if (!timer) timer = setTimeout(flush, 250); };
    function enqueueChange(event) {
      changed.set(event.type + ':' + event.resource_type + ':' + event.resource_id, event);
      schedule();
    }
    enqueueRef.current = enqueueChange;
    const visible = () => { if (document.visibilityState !== 'hidden' && (refreshAll || changed.size)) schedule(); };
    document.addEventListener('visibilitychange', visible);
    // Aliran yang putus adalah tanda paling cepat bahwa server mati, apa pun halaman yang terbuka.
    const onDisconnect = () => { void checkServer(); };
    void connectRealtime({ signal: controller.signal, onDisconnect, onEvent: (type, data) => {
      if (type === 'ready') {
        if (isServerDown()) void checkServer();
        initialSync = !connected;
        connected = true;
        refreshAll = true;
        schedule();
      }
      if (type === 'change' && data.schema_version === 1 &&
        [ACADEMIC_SETTINGS_UPDATED, 'pengajuan.review.updated', 'pengajuan.administration.updated', 'pengajuan.assignment.updated', 'bimbingan.updated', 'bimbingan.draft.updated', 'notifikasi.updated'].includes(data.type) &&
        Number.isSafeInteger(data.resource_id)) {
        enqueueChange(data);
      }
    } });
    return () => {
      enqueueRef.current = null;
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [client, user?.activeRole]);
  useEffect(() => () => { void client.cancelQueries(); client.clear(); }, [client]);
  return (
    <QueryClientProvider client={client}>
      <RealtimeChangesContext.Provider value={enqueue}>{children}</RealtimeChangesContext.Provider>
    </QueryClientProvider>
  );
}

export default function ServerDataProvider({ children }) {
  const { session } = useAuth();
  const user = session?.user;
  return <ScopedDataProvider key={user ? `${user.id}:${user.activeRole}` : 'anonymous'} user={user}>{children}</ScopedDataProvider>;
}
