import { useEffect, useState } from 'preact/hooks';

/**
 * The current time, refreshed every `intervalMs` while active (pass null to
 * stop). This only decides how often the screen REDRAWS: the timer's real
 * time always comes from timestamps, so a slow or frozen interval in a
 * background tab can't make it wrong. Coming back to the tab refreshes at once.
 */
export function useNow(intervalMs: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (intervalMs === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [intervalMs]);

  return now;
}
