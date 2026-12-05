// Study-time totals from the session log. Pure functions; "today" and
// "this week" use the phone's local time zone, so a session at 11:50 pm IST
// counts toward the right day.

import type { SessionRecord } from './timer';

/** Midnight (local time) at the start of the day containing `ts`. */
export function startOfLocalDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Monday 00:00 (local time) of the week containing `ts`. */
export function startOfLocalWeek(ts: number): number {
  const d = new Date(startOfLocalDay(ts));
  const daysSinceMonday = (d.getDay() + 6) % 7; // getDay(): Sunday = 0
  d.setDate(d.getDate() - daysSinceMonday);
  return d.getTime();
}

export interface FocusTotals {
  todayMs: number;
  weekMs: number;
}

/**
 * Total focus time today and this week. Counts stopped sessions too (time
 * studied is time studied) but never breaks. A session belongs to the day
 * it started.
 */
export function focusTotals(sessions: readonly SessionRecord[], now: number): FocusTotals {
  const dayStart = startOfLocalDay(now);
  const weekStart = startOfLocalWeek(now);
  let todayMs = 0;
  let weekMs = 0;
  for (const s of sessions) {
    if (s.phase !== 'focus') continue;
    if (s.startedAt >= weekStart) weekMs += s.focusedMs;
    if (s.startedAt >= dayStart) todayMs += s.focusedMs;
  }
  return { todayMs, weekMs };
}
