import { useCallback, useEffect, useState } from 'react';

/** Hitung mundur per detik; `start(detik)` memulai ulang. */
export default function useCountdown() {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return undefined;
    const timeout = setTimeout(() => setRemaining((current) => current - 1), 1000);
    return () => clearTimeout(timeout);
  }, [remaining]);

  const start = useCallback((seconds) => setRemaining(seconds), []);
  return { remaining, start };
}
