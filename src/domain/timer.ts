// Pomodoro timer logic: a pure state machine driven by timestamps.
//
// The key idea: never count ticks. On Android, Chrome slows timers in
// background tabs and freezes them when the screen is off, so a
// "secondsLeft--" counter would drift badly. Instead:
//   - while running, we store WHEN the phase ends (`endsAt`)
//   - "time left" is always computed fresh: endsAt - now
//   - while paused, the clock isn't moving, so we store `remainingMs` instead
//   - `now` is always a parameter, never Date.now() in here, so tests can
//     check a 25-minute session in milliseconds with made-up timestamps.
// Every function returns a NEW state object and never changes the old one.

export type Phase = 'focus' | 'short_break' | 'long_break';

export interface TimerSettings {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  /** A long break replaces the short one after every Nth completed focus. */
  longBreakEvery: number;
}

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
};

/** Allowed range for each setting, in whole numbers. Shown in the form too. */
export const TIMER_LIMITS: Record<keyof TimerSettings, { min: number; max: number }> = {
  focusMin: { min: 1, max: 180 },
  shortBreakMin: { min: 1, max: 60 },
  longBreakMin: { min: 1, max: 120 },
  longBreakEvery: { min: 1, max: 12 },
};

export type TimerSettingsForm = Record<keyof TimerSettings, string>;

/**
 * Checks what the user typed. Returns the settings, or an error message per
 * field that's not a whole number in range.
 */
export function parseTimerSettings(
  form: TimerSettingsForm,
):
  | { ok: true; settings: TimerSettings }
  | { ok: false; errors: Partial<Record<keyof TimerSettings, string>> } {
  const settings = { ...DEFAULT_TIMER_SETTINGS };
  const errors: Partial<Record<keyof TimerSettings, string>> = {};
  for (const key of Object.keys(TIMER_LIMITS) as (keyof TimerSettings)[]) {
    const { min, max } = TIMER_LIMITS[key];
    const text = form[key].trim();
    const n = Number(text);
    if (text === '' || !Number.isInteger(n) || n < min || n > max) {
      errors[key] = `Enter a whole number from ${min} to ${max}.`;
    } else {
      settings[key] = n;
    }
  }
  return Object.keys(errors).length === 0 ? { ok: true, settings } : { ok: false, errors };
}

export function timerSettingsToForm(s: TimerSettings): TimerSettingsForm {
  return {
    focusMin: String(s.focusMin),
    shortBreakMin: String(s.shortBreakMin),
    longBreakMin: String(s.longBreakMin),
    longBreakEvery: String(s.longBreakEvery),
  };
}

/**
 * `focusCount` = focus phases completed so far; decides when the long break
 * comes. `topicId` = syllabus topic being studied, or null.
 */
export type TimerState =
  | { status: 'idle'; phase: Phase; focusCount: number }
  | {
      status: 'running';
      phase: Phase;
      focusCount: number;
      topicId: string | null;
      plannedMs: number;
      /** When this phase was first started (pauses don't change it). */
      startedAt: number;
      /** When the phase will be over, if not paused again. */
      endsAt: number;
    }
  | {
      status: 'paused';
      phase: Phase;
      focusCount: number;
      topicId: string | null;
      plannedMs: number;
      startedAt: number;
      remainingMs: number;
    };

/** One finished or abandoned phase, ready to be saved to the session log. */
export interface SessionRecord {
  phase: Phase;
  topicId: string | null;
  startedAt: number;
  endedAt: number;
  plannedMs: number;
  /** Time the clock actually ran, excluding pauses. */
  focusedMs: number;
  /** True if the phase ran to zero; false if the user stopped it early. */
  completed: boolean;
}

/** A session once saved to the log. `id` is a random UUID so backups can merge safely. */
export interface LoggedSession extends SessionRecord {
  id: string;
}

export const INITIAL_TIMER_STATE: TimerState = { status: 'idle', phase: 'focus', focusCount: 0 };

const MINUTE_MS = 60_000;

export function phaseDurationMs(phase: Phase, settings: TimerSettings): number {
  switch (phase) {
    case 'focus':
      return settings.focusMin * MINUTE_MS;
    case 'short_break':
      return settings.shortBreakMin * MINUTE_MS;
    case 'long_break':
      return settings.longBreakMin * MINUTE_MS;
  }
}

/**
 * Which phase comes after `phase`. `focusCount` is the count BEFORE the
 * focus that just ended, so that focus was number focusCount + 1.
 */
export function nextPhase(phase: Phase, focusCount: number, settings: TimerSettings): Phase {
  if (phase !== 'focus') return 'focus';
  const thisFocusNumber = focusCount + 1;
  return thisFocusNumber % settings.longBreakEvery === 0 ? 'long_break' : 'short_break';
}

/** idle → running. Does nothing if a phase is already running or paused. */
export function start(
  state: TimerState,
  now: number,
  settings: TimerSettings,
  topicId: string | null = null,
): TimerState {
  if (state.status !== 'idle') return state;
  const plannedMs = phaseDurationMs(state.phase, settings);
  return {
    status: 'running',
    phase: state.phase,
    focusCount: state.focusCount,
    topicId,
    plannedMs,
    startedAt: now,
    endsAt: now + plannedMs,
  };
}

/** running → paused: freeze the time left. Any other status: unchanged. */
export function pause(state: TimerState, now: number): TimerState {
  if (state.status !== 'running') return state;
  const { endsAt, ...rest } = state;
  return { ...rest, status: 'paused', remainingMs: Math.max(0, endsAt - now) };
}

/** paused → running: the new end time is "now + whatever was left". */
export function resume(state: TimerState, now: number): TimerState {
  if (state.status !== 'paused') return state;
  const { remainingMs: left, ...rest } = state;
  return { ...rest, status: 'running', endsAt: now + left };
}

/** Milliseconds left in the current phase. Never negative. */
export function remainingMs(state: TimerState, now: number, settings: TimerSettings): number {
  switch (state.status) {
    case 'idle':
      return phaseDurationMs(state.phase, settings);
    case 'paused':
      return state.remainingMs;
    case 'running':
      return Math.max(0, state.endsAt - now);
  }
}

/** True only when running and the time is up. */
export function isDone(state: TimerState, now: number): boolean {
  return state.status === 'running' && now >= state.endsAt;
}

/**
 * The running phase hit zero: log it and move to the next phase (idle).
 * `endedAt` is `endsAt`, not `now`: if the phone was asleep and this runs two
 * hours late, the session still really ended when the timer ran out.
 */
export function finish(
  state: TimerState,
  now: number,
  settings: TimerSettings,
): { state: TimerState; session: SessionRecord | null } {
  if (state.status !== 'running' || !isDone(state, now)) return { state, session: null };

  const wasFocus = state.phase === 'focus';
  return {
    state: {
      status: 'idle',
      phase: nextPhase(state.phase, state.focusCount, settings),
      focusCount: wasFocus ? state.focusCount + 1 : state.focusCount,
    },
    session: {
      phase: state.phase,
      topicId: state.topicId,
      startedAt: state.startedAt,
      endedAt: state.endsAt,
      plannedMs: state.plannedMs,
      focusedMs: state.plannedMs, // ran to zero, so the whole planned time was used
      completed: true,
    },
  };
}

/**
 * The user gave up early: log the partial session (completed: false) and go
 * back to idle in the SAME phase. Stopping doesn't count as a completed focus.
 */
export function stop(
  state: TimerState,
  now: number,
  settings: TimerSettings,
): { state: TimerState; session: SessionRecord | null } {
  if (state.status === 'idle') return { state, session: null };

  const left = remainingMs(state, now, settings);
  return {
    state: { status: 'idle', phase: state.phase, focusCount: state.focusCount },
    session: {
      phase: state.phase,
      topicId: state.topicId,
      startedAt: state.startedAt,
      endedAt: now,
      plannedMs: state.plannedMs,
      focusedMs: state.plannedMs - left,
      completed: false,
    },
  };
}
