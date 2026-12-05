import { describe, expect, it } from 'vitest';
import { focusTotals, startOfLocalDay, startOfLocalWeek } from './stats';
import type { SessionRecord } from './timer';

// new Date(y, m, d, h, min) builds LOCAL times, so these tests pass in any
// time zone. Month is 0-based: 10 = November, 11 = December.
// The week used here: Mon 30 Nov … Thu 3 Dec … Sun 6 Dec 2026.
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();
const nov = (day: number, hour: number) => new Date(2026, 10, day, hour).getTime();
const MIN = 60_000;

function session(startedAt: number, focusedMs: number, phase: SessionRecord['phase'] = 'focus') {
  return {
    phase,
    topicId: null,
    startedAt,
    endedAt: startedAt + focusedMs,
    plannedMs: 25 * MIN,
    focusedMs,
    completed: true,
  } satisfies SessionRecord;
}

describe('day and week boundaries', () => {
  it('starts the day at local midnight', () => {
    expect(startOfLocalDay(at(3, 23, 50))).toBe(at(3, 0));
  });

  it('starts the week on Monday', () => {
    expect(startOfLocalWeek(at(3, 15))).toBe(nov(30, 0)); // Thu 3 Dec → Mon 30 Nov
    expect(startOfLocalWeek(nov(30, 0))).toBe(nov(30, 0)); // Monday itself
    expect(startOfLocalWeek(at(6, 22))).toBe(nov(30, 0)); // Sunday is still the same week
  });
});

describe('focusTotals', () => {
  const now = at(3, 20); // Thursday evening

  it('adds focus time for today and this week', () => {
    const sessions = [
      session(at(3, 9), 25 * MIN), // today
      session(at(3, 18), 10 * MIN), // today, stopped early
      session(at(2, 21), 25 * MIN), // Wednesday
      session(nov(30, 7), 25 * MIN), // Monday
    ];
    expect(focusTotals(sessions, now)).toEqual({ todayMs: 35 * MIN, weekMs: 85 * MIN });
  });

  it('ignores breaks', () => {
    expect(focusTotals([session(at(3, 9), 5 * MIN, 'short_break')], now).todayMs).toBe(0);
  });

  it('ignores sessions from last week', () => {
    const sundayBefore = nov(29, 23); // Sun 29 Nov, 11 pm
    expect(focusTotals([session(sundayBefore, 25 * MIN)], now).weekMs).toBe(0);
  });

  it('counts a late-night session toward the day it started', () => {
    const lateNight = session(at(2, 23, 50), 25 * MIN); // Wed 23:50 → Thu 00:15
    expect(focusTotals([lateNight], now).todayMs).toBe(0);
  });
});
