// Backup file format: building it, and checking a file before importing it.
//
// Validation is hand-written instead of using a schema library: it's a few
// dozen lines we can read top to bottom, and it adds nothing to the bundle.
// The rule: if ANY record is broken, reject the whole file. A half-imported
// backup would be worse than none.

import { ERROR_TYPES, SOURCES, type Mistake } from './mistakes';
import { TOPIC_STATUSES, type TopicProgress } from './syllabus';
import type { LoggedSession, Phase, TimerSettings } from './timer';

export const BACKUP_APP = 'abhyas';
/** Bump when the file's shape changes, and add a migration below. */
export const BACKUP_VERSION = 1;

export interface BackupSettings {
  timerSettings?: TimerSettings;
  keepAwake?: boolean;
}

export interface BackupData {
  topicProgress: TopicProgress[];
  sessions: LoggedSession[];
  mistakes: Mistake[];
  settings: BackupSettings;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  backupVersion: typeof BACKUP_VERSION;
  /** ISO date, for humans reading the file. */
  exportedAt: string;
  syllabusVersion: string;
  data: BackupData;
}

export function buildBackup(data: BackupData, now: number, syllabusVersion: string): BackupFile {
  return {
    app: BACKUP_APP,
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    syllabusVersion,
    data,
  };
}

/** e.g. abhyas-backup-2026-12-07.json (local date). */
export function backupFileName(now: number): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `abhyas-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export interface BackupCounts {
  mistakes: number;
  sessions: number;
  topics: number;
}

export function countBackup(data: BackupData): BackupCounts {
  return {
    mistakes: data.mistakes.length,
    sessions: data.sessions.length,
    topics: data.topicProgress.length,
  };
}

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; error: string };

/** Checks a backup file's text. Never throws: every problem becomes a readable message. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail("This file isn't valid JSON, so it can't be an Abhyas backup.");
  }

  if (!isObject(raw) || raw.app !== BACKUP_APP) return fail("This isn't an Abhyas backup file.");

  const version = raw.backupVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return fail('This backup file is damaged (missing version).');
  }
  if (version > BACKUP_VERSION) {
    return fail(
      'This backup was made by a newer version of Abhyas. Update the app, then try again.',
    );
  }
  // Older versions would be upgraded here, one step at a time:
  // if (version === 1) raw = migrateV1toV2(raw); ...

  if (!isString(raw.exportedAt) || !isString(raw.syllabusVersion) || !isObject(raw.data)) {
    return fail('This backup file is damaged (missing header fields).');
  }

  const { data } = raw;
  const problems: string[] = [];
  const topicProgress = checkList(data.topicProgress, 'topicProgress', isTopicProgress, problems);
  const sessions = checkList(data.sessions, 'sessions', isSession, problems);
  const mistakes = checkList(data.mistakes, 'mistakes', isMistake, problems);
  const settings = data.settings === undefined ? {} : data.settings;
  if (!isSettings(settings)) problems.push('settings are invalid');

  checkUnique(topicProgress, (r) => r.topicId, 'topicProgress', problems);
  checkUnique(sessions, (r) => r.id, 'sessions', problems);
  checkUnique(mistakes, (r) => r.id, 'mistakes', problems);

  if (problems.length > 0) {
    const shown = problems.slice(0, 3).join('; ');
    const more = problems.length > 3 ? ` (and ${problems.length - 3} more)` : '';
    return fail(`This backup file is damaged: ${shown}${more}. Nothing was imported.`);
  }

  return {
    ok: true,
    backup: {
      app: BACKUP_APP,
      backupVersion: BACKUP_VERSION,
      exportedAt: raw.exportedAt,
      syllabusVersion: raw.syllabusVersion,
      data: { topicProgress, sessions, mistakes, settings: settings as BackupSettings },
    },
  };
}

// ---- small checking helpers ----

function fail(error: string): ParseResult {
  return { ok: false, error };
}

type Obj = Record<string, unknown>;

function isObject(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function isString(v: unknown): v is string {
  return typeof v === 'string';
}
function isId(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= 100;
}
function isTime(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}
function isOneOf<T extends string>(values: readonly T[], v: unknown): v is T {
  return typeof v === 'string' && (values as readonly string[]).includes(v);
}

const PHASES: readonly Phase[] = ['focus', 'short_break', 'long_break'];

function isTopicProgress(v: unknown): v is TopicProgress {
  return isObject(v) && isId(v.topicId) && isOneOf(TOPIC_STATUSES, v.status) && isTime(v.updatedAt);
}

function isSession(v: unknown): v is LoggedSession {
  return (
    isObject(v) &&
    isId(v.id) &&
    isOneOf(PHASES, v.phase) &&
    (v.topicId === null || isId(v.topicId)) &&
    isTime(v.startedAt) &&
    isTime(v.endedAt) &&
    isTime(v.plannedMs) &&
    isTime(v.focusedMs) &&
    typeof v.completed === 'boolean'
  );
}

function isMistake(v: unknown): v is Mistake {
  // Topic IDs are only checked for shape, not against today's syllabus:
  // a topic renamed or removed later must not make an old backup unusable.
  return (
    isObject(v) &&
    isId(v.id) &&
    Array.isArray(v.topicIds) &&
    v.topicIds.length > 0 &&
    v.topicIds.every(isId) &&
    isOneOf(ERROR_TYPES, v.errorType) &&
    isOneOf(SOURCES, v.source) &&
    isString(v.sourceDetail) &&
    isString(v.whatWentWrong) &&
    isString(v.fix) &&
    typeof v.marksLost === 'number' &&
    Number.isInteger(v.marksLost) &&
    v.marksLost >= 0 &&
    (v.status === 'open' || v.status === 'fixed') &&
    isTime(v.createdAt) &&
    isTime(v.updatedAt) &&
    (v.fixedAt === null || isTime(v.fixedAt)) &&
    (v.pyqRef === null || isId(v.pyqRef)) &&
    (v.lectureRef === null || isId(v.lectureRef))
  );
}

function isSettings(v: unknown): v is BackupSettings {
  if (!isObject(v)) return false;
  if (v.keepAwake !== undefined && typeof v.keepAwake !== 'boolean') return false;
  if (v.timerSettings === undefined) return true;
  const t = v.timerSettings;
  const minutes = (n: unknown) => typeof n === 'number' && n > 0 && n <= 180;
  return (
    isObject(t) &&
    minutes(t.focusMin) &&
    minutes(t.shortBreakMin) &&
    minutes(t.longBreakMin) &&
    typeof t.longBreakEvery === 'number' &&
    Number.isInteger(t.longBreakEvery) &&
    t.longBreakEvery >= 1
  );
}

function checkList<T>(
  value: unknown,
  name: string,
  isValid: (v: unknown) => v is T,
  problems: string[],
): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    problems.push(`${name} is not a list`);
    return [];
  }
  value.forEach((item, i) => {
    if (!isValid(item)) problems.push(`${name} #${i + 1} is invalid`);
  });
  return value as T[];
}

function checkUnique<T>(list: T[], key: (item: T) => string, name: string, problems: string[]) {
  const seen = new Set<string>();
  for (const item of list) {
    const k = key(item);
    if (seen.has(k)) {
      problems.push(`${name} has a duplicate entry (${k})`);
      return;
    }
    seen.add(k);
  }
}
