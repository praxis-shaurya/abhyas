import { db } from '../db';
import {
  DEFAULT_TIMER_SETTINGS,
  INITIAL_TIMER_STATE,
  type TimerSettings,
  type TimerState,
} from '../../domain/timer';

// Typed access to the key-value table. Each key has one getter and one
// setter here, so the rest of the app never deals with `unknown`.

async function get<T>(key: string): Promise<T | undefined> {
  const row = await db.kv.get(key);
  return row?.value as T | undefined;
}

async function set(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value });
}

/** The timer as it was when last saved, so a reload or closed tab resumes it. */
export async function getTimerState(): Promise<TimerState> {
  return (await get<TimerState>('timerState')) ?? INITIAL_TIMER_STATE;
}

export function saveTimerState(state: TimerState): Promise<void> {
  return set('timerState', state);
}

export async function getTimerSettings(): Promise<TimerSettings> {
  // Spread over the defaults so settings saved by an older version that
  // lacks a newer field still get a sensible value for it.
  return { ...DEFAULT_TIMER_SETTINGS, ...(await get<Partial<TimerSettings>>('timerSettings')) };
}

export function setTimerSettings(settings: TimerSettings): Promise<void> {
  return set('timerSettings', settings);
}

export async function getKeepAwake(): Promise<boolean> {
  return (await get<boolean>('keepAwake')) ?? false;
}

export function setKeepAwake(on: boolean): Promise<void> {
  return set('keepAwake', on);
}

/** When the user last exported a backup, to remind them if it's been a while. */
export async function getLastExportAt(): Promise<number | null> {
  return (await get<number>('lastExportAt')) ?? null;
}

export function setLastExportAt(ts: number): Promise<void> {
  return set('lastExportAt', ts);
}
