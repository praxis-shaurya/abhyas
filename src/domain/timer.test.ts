// The spec for timer.ts. Each test is one rule the timer must follow.
// If you think a rule is wrong, change the test first, then the code, and
// say why in the commit message.

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIMER_SETTINGS as S,
  INITIAL_TIMER_STATE,
  finish,
  isDone,
  nextPhase,
  parseTimerSettings,
  pause,
  remainingMs,
  resume,
  start,
  stop,
  timerSettingsToForm,
  type TimerState,
} from './timer';

const MIN = 60_000;
const T0 = 1_700_000_000_000; // an arbitrary "now"; the exact value doesn't matter
const FOCUS = 25 * MIN; // default focus length

/** A focus phase started at T0 on a topic. */
const runningFocus = () => start(INITIAL_TIMER_STATE, T0, S, 'phy-kinematics-projectile');

describe('nextPhase', () => {
  it('goes back to focus after any break', () => {
    expect(nextPhase('short_break', 1, S)).toBe('focus');
    expect(nextPhase('long_break', 4, S)).toBe('focus');
  });

  it('gives a short break after most focus phases', () => {
    expect(nextPhase('focus', 0, S)).toBe('short_break'); // 1st focus done
    expect(nextPhase('focus', 4, S)).toBe('short_break'); // 5th focus done
  });

  it('gives a long break after every 4th focus', () => {
    expect(nextPhase('focus', 3, S)).toBe('long_break'); // 4th focus done
    expect(nextPhase('focus', 7, S)).toBe('long_break'); // 8th focus done
  });
});

describe('start', () => {
  it('starts the idle phase and records when it will end', () => {
    expect(runningFocus()).toEqual({
      status: 'running',
      phase: 'focus',
      focusCount: 0,
      topicId: 'phy-kinematics-projectile',
      plannedMs: FOCUS,
      startedAt: T0,
      endsAt: T0 + FOCUS,
    });
  });

  it('uses the length of whichever phase is next', () => {
    const idleBreak: TimerState = { status: 'idle', phase: 'short_break', focusCount: 1 };
    const s = start(idleBreak, T0, S);
    expect(s).toMatchObject({ phase: 'short_break', plannedMs: 5 * MIN, topicId: null });
  });

  it('does nothing if a phase is already running', () => {
    const running = runningFocus();
    expect(start(running, T0 + MIN, S)).toBe(running);
  });

  it('never mutates the state it was given', () => {
    const frozen = Object.freeze({ ...INITIAL_TIMER_STATE });
    expect(() => start(frozen, T0, S)).not.toThrow();
    expect(frozen.status).toBe('idle');
  });
});

describe('remainingMs', () => {
  it('shows the full phase length while idle', () => {
    expect(remainingMs(INITIAL_TIMER_STATE, T0, S)).toBe(FOCUS);
  });

  it('is computed from the end time, however rarely you ask', () => {
    const s = runningFocus();
    expect(remainingMs(s, T0 + 10 * MIN, S)).toBe(15 * MIN);
    expect(remainingMs(s, T0 + 10 * MIN + 500, S)).toBe(15 * MIN - 500);
  });

  it('never goes negative, even hours after the end', () => {
    expect(remainingMs(runningFocus(), T0 + 3 * 60 * MIN, S)).toBe(0);
  });
});

describe('pause and resume', () => {
  it('freezes the remaining time while paused', () => {
    const paused = pause(runningFocus(), T0 + 10 * MIN);
    expect(paused).toMatchObject({ status: 'paused', remainingMs: 15 * MIN, startedAt: T0 });
    expect(remainingMs(paused, T0 + 50 * MIN, S)).toBe(15 * MIN);
  });

  it('continues from where it paused, however long the pause was', () => {
    const paused = pause(runningFocus(), T0 + 10 * MIN);
    const resumed = resume(paused, T0 + 70 * MIN); // an hour-long pause
    expect(resumed).toMatchObject({ status: 'running', endsAt: T0 + 85 * MIN, startedAt: T0 });
    expect(remainingMs(resumed, T0 + 70 * MIN, S)).toBe(15 * MIN);
  });

  it('ignores pause when not running and resume when not paused', () => {
    expect(pause(INITIAL_TIMER_STATE, T0)).toBe(INITIAL_TIMER_STATE);
    const running = runningFocus();
    expect(resume(running, T0 + MIN)).toBe(running);
  });
});

describe('isDone', () => {
  it('is true from the exact end time onwards', () => {
    const s = runningFocus();
    expect(isDone(s, T0 + FOCUS - 1)).toBe(false);
    expect(isDone(s, T0 + FOCUS)).toBe(true);
    expect(isDone(s, T0 + FOCUS + 60 * MIN)).toBe(true);
  });

  it('is never true for idle or paused timers', () => {
    expect(isDone(INITIAL_TIMER_STATE, T0 + 99 * MIN)).toBe(false);
    expect(isDone(pause(runningFocus(), T0 + MIN), T0 + 99 * MIN)).toBe(false);
  });
});

describe('finish', () => {
  it('logs a completed focus and moves to a short break', () => {
    const { state, session } = finish(runningFocus(), T0 + FOCUS, S);
    expect(state).toEqual({ status: 'idle', phase: 'short_break', focusCount: 1 });
    expect(session).toEqual({
      phase: 'focus',
      topicId: 'phy-kinematics-projectile',
      startedAt: T0,
      endedAt: T0 + FOCUS,
      plannedMs: FOCUS,
      focusedMs: FOCUS,
      completed: true,
    });
  });

  it('records the real end time even if called hours late (phone was asleep)', () => {
    const { session } = finish(runningFocus(), T0 + FOCUS + 2 * 60 * MIN, S);
    expect(session?.endedAt).toBe(T0 + FOCUS);
  });

  it('excludes paused time from focusedMs', () => {
    const paused = pause(runningFocus(), T0 + 10 * MIN);
    const resumed = resume(paused, T0 + 70 * MIN);
    const { session } = finish(resumed, T0 + 85 * MIN, S);
    expect(session).toMatchObject({ startedAt: T0, endedAt: T0 + 85 * MIN, focusedMs: FOCUS });
  });

  it('moves to a long break after the 4th focus', () => {
    const fourth = start({ status: 'idle', phase: 'focus', focusCount: 3 }, T0, S);
    expect(finish(fourth, T0 + FOCUS, S).state).toEqual({
      status: 'idle',
      phase: 'long_break',
      focusCount: 4,
    });
  });

  it('goes back to focus after a break, without counting the break', () => {
    const brk = start({ status: 'idle', phase: 'short_break', focusCount: 1 }, T0, S);
    const { state, session } = finish(brk, T0 + 5 * MIN, S);
    expect(state).toEqual({ status: 'idle', phase: 'focus', focusCount: 1 });
    expect(session?.phase).toBe('short_break');
  });

  it('does nothing if the time is not up yet', () => {
    const running = runningFocus();
    expect(finish(running, T0 + MIN, S)).toEqual({ state: running, session: null });
  });
});

describe('stop', () => {
  it('logs a partial session and resets the same phase', () => {
    const { state, session } = stop(runningFocus(), T0 + 10 * MIN, S);
    expect(state).toEqual({ status: 'idle', phase: 'focus', focusCount: 0 });
    expect(session).toMatchObject({
      phase: 'focus',
      endedAt: T0 + 10 * MIN,
      focusedMs: 10 * MIN,
      completed: false,
    });
  });

  it('counts only the time before the pause when stopped while paused', () => {
    const paused = pause(runningFocus(), T0 + 10 * MIN);
    const { session } = stop(paused, T0 + 40 * MIN, S);
    expect(session).toMatchObject({ endedAt: T0 + 40 * MIN, focusedMs: 10 * MIN });
  });

  it('does nothing when idle', () => {
    expect(stop(INITIAL_TIMER_STATE, T0, S)).toEqual({ state: INITIAL_TIMER_STATE, session: null });
  });
});

describe('timer settings form', () => {
  const form = { focusMin: '50', shortBreakMin: '10', longBreakMin: '20', longBreakEvery: '3' };

  it('accepts whole numbers in range', () => {
    expect(parseTimerSettings(form)).toEqual({
      ok: true,
      settings: { focusMin: 50, shortBreakMin: 10, longBreakMin: 20, longBreakEvery: 3 },
    });
  });

  it('rejects blanks, decimals, zero and too-large values, per field', () => {
    const result = parseTimerSettings({
      focusMin: '',
      shortBreakMin: '2.5',
      longBreakMin: '0',
      longBreakEvery: '13',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual([
      'focusMin',
      'longBreakEvery',
      'longBreakMin',
      'shortBreakMin',
    ]);
  });

  it('round-trips through the form', () => {
    expect(parseTimerSettings(timerSettingsToForm(S))).toEqual({ ok: true, settings: S });
  });
});
