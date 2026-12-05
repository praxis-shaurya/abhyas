// Turning milliseconds into text for the screen.

/**
 * Countdown display, "mm:ss". Rounds UP to whole seconds so a fresh 25-minute
 * timer shows 25:00 (not 24:59) and 00:00 appears only when time is truly up.
 */
export function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Study totals, e.g. "0m", "45m", "2h 05m". Rounds down to whole minutes. */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours === 0 ? `${minutes}m` : `${hours}h ${String(minutes).padStart(2, '0')}m`;
}
