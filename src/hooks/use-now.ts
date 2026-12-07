import { useEffect, useState } from 'react';

/** Şu anki zaman; varsayılan 30 sn'de bir yenilenir (geri sayım vb. için). */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
