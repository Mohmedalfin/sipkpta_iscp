import { useEffect, useRef, useSyncExternalStore } from 'react';
import { checkServer } from '../services/api.js';
import { isServerDown, onServerRecovered, subscribeServerStatus } from '../services/serverStatus.js';

/** Menjalankan `reload` saat server kembali bisa dihubungi. */
export function useOnServerRecovered(reload) {
  const latest = useRef(reload);
  useEffect(() => { latest.current = reload; });
  useEffect(() => onServerRecovered(() => latest.current()), []);
}

/** `true` selama server tidak dapat dihubungi; perubahan jaringan peramban memicu pemeriksaan ulang. */
export default function useServerStatus() {
  useEffect(() => {
    // Diperiksa, bukan langsung dianggap mati: server lokal tetap terjangkau tanpa internet.
    const check = () => { void checkServer(); };
    window.addEventListener('offline', check);
    window.addEventListener('online', check);
    return () => {
      window.removeEventListener('offline', check);
      window.removeEventListener('online', check);
    };
  }, []);
  return useSyncExternalStore(subscribeServerStatus, isServerDown, isServerDown);
}
