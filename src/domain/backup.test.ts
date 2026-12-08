import { describe, expect, it } from 'vitest';
import { backupFileName, buildBackup, countBackup, parseBackup, type BackupData } from './backup';
import { createMistake } from './mistakes';

const T0 = 1_700_000_000_000;

const data: BackupData = {
  topicProgress: [{ topicId: 'phy-units-si', status: 'revised', updatedAt: T0 }],
  sessions: [
    {
      id: 's1',
      phase: 'focus',
      topicId: 'phy-units-si',
      startedAt: T0,
      endedAt: T0 + 1500000,
      plannedMs: 1500000,
      focusedMs: 1500000,
      completed: true,
    },
  ],
  mistakes: [
    createMistake(
      {
        topicIds: ['phy-units-si'],
        errorType: 'calculation_slip',
        source: 'pyq',
        sourceDetail: 'JEE Main 2024 Q12',
        whatWentWrong: '',
        fix: '',
        marksLost: 4,
      },
      T0,
      'm1',
    ),
  ],
  settings: {
    keepAwake: true,
    timerSettings: { focusMin: 50, shortBreakMin: 10, longBreakMin: 20, longBreakEvery: 3 },
  },
};

const file = () => buildBackup(data, T0, '2026.1');
const text = (value: unknown) => JSON.stringify(value);

/** A copy of the backup with one change made to its data. */
function tampered(change: (copy: Record<string, any>) => void): string {
  const copy = structuredClone(file()) as Record<string, any>;
  change(copy);
  return text(copy);
}

describe('round trip', () => {
  it('reads back exactly what it wrote', () => {
    expect(parseBackup(text(file()))).toEqual({ ok: true, backup: file() });
  });

  it('counts what a backup contains', () => {
    expect(countBackup(data)).toEqual({ mistakes: 1, sessions: 1, topics: 1 });
  });

  it('names files by local date', () => {
    expect(backupFileName(new Date(2026, 11, 7, 23, 59).getTime())).toBe(
      'abhyas-backup-2026-12-07.json',
    );
  });
});

describe('rejecting bad files', () => {
  const error = (t: string) => {
    const result = parseBackup(t);
    return result.ok ? null : result.error;
  };

  it('rejects text that is not JSON', () => {
    expect(error('not json {')).toMatch(/isn't valid JSON/);
  });

  it('rejects JSON from some other app', () => {
    expect(error(text({ app: 'other', backupVersion: 1 }))).toMatch(/isn't an Abhyas backup/);
  });

  it('asks for an update when the backup comes from a newer version', () => {
    expect(error(tampered((c) => (c.backupVersion = 99)))).toMatch(/newer version/);
  });

  it('rejects the whole file if a single mistake is broken', () => {
    expect(error(tampered((c) => (c.data.mistakes[0].errorType = 'bad_luck')))).toMatch(
      /mistakes #1 is invalid.*Nothing was imported/,
    );
  });

  it('rejects duplicate ids', () => {
    expect(error(tampered((c) => c.data.mistakes.push(c.data.mistakes[0])))).toMatch(/duplicate/);
  });

  it('rejects a list that is not a list', () => {
    expect(error(tampered((c) => (c.data.sessions = 'lots')))).toMatch(/sessions is not a list/);
  });

  it('rejects silly timer settings', () => {
    expect(error(tampered((c) => (c.data.settings.timerSettings.focusMin = -5)))).toMatch(
      /settings/,
    );
  });

  it('keeps mistakes whose topic no longer exists in the syllabus', () => {
    expect(
      parseBackup(tampered((c) => (c.data.mistakes[0].topicIds = ['phy-removed-topic']))).ok,
    ).toBe(true);
  });

  it('treats missing lists as empty', () => {
    const result = parseBackup(tampered((c) => delete c.data.sessions));
    expect(result.ok && result.backup.data.sessions).toEqual([]);
  });
});
