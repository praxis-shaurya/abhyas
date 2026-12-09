// Runs the real Dexie code against an in-memory IndexedDB (fake-indexeddb),
// so export → import is tested end to end without a browser.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import { deleteAllData, readAllData, replaceAllData } from './backup';
import { buildBackup, parseBackup } from '../../domain/backup';
import { createMistake } from '../../domain/mistakes';
import { saveTimerState, setLastExportAt } from './kv';
import { start, INITIAL_TIMER_STATE, DEFAULT_TIMER_SETTINGS } from '../../domain/timer';

const T0 = 1_700_000_000_000;
const mistake = createMistake(
  {
    topicIds: ['phy-units-si'],
    errorType: 'concept_gap',
    source: 'book',
    sourceDetail: '',
    whatWentWrong: '',
    fix: '',
    marksLost: 4,
  },
  T0,
  'm1',
);

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('backup through the real database', () => {
  it('exports, survives JSON, and imports back identically', async () => {
    await db.mistakes.add(mistake);
    await db.topicProgress.add({ topicId: 'phy-units-si', status: 'confident', updatedAt: T0 });
    await db.kv.put({ key: 'keepAwake', value: true });

    const json = JSON.stringify(buildBackup(await readAllData(), T0, '2026.1'));
    const parsed = parseBackup(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    // Wipe, then restore from the file.
    await db.delete();
    await db.open();
    await replaceAllData(parsed.backup.data);

    expect(await readAllData()).toEqual({
      topicProgress: [{ topicId: 'phy-units-si', status: 'confident', updatedAt: T0 }],
      sessions: [],
      mistakes: [mistake],
      settings: { keepAwake: true },
    });
  });

  it('replaces existing data instead of mixing it in, and resets a running timer', async () => {
    await db.mistakes.add({ ...mistake, id: 'old' });
    await saveTimerState(start(INITIAL_TIMER_STATE, T0, DEFAULT_TIMER_SETTINGS));
    await setLastExportAt(T0);

    await replaceAllData({ topicProgress: [], sessions: [], mistakes: [mistake], settings: {} });

    expect((await db.mistakes.toArray()).map((m) => m.id)).toEqual(['m1']);
    expect(await db.kv.get('timerState')).toBeUndefined();
    // Device-only bookkeeping is kept.
    expect((await db.kv.get('lastExportAt'))?.value).toBe(T0);
  });

  it('leaves the old data untouched if the import fails partway', async () => {
    await db.mistakes.add({ ...mistake, id: 'keep-me' });
    // Two mistakes with the same id make bulkAdd fail inside the transaction.
    await expect(
      replaceAllData({
        topicProgress: [],
        sessions: [],
        mistakes: [mistake, mistake],
        settings: {},
      }),
    ).rejects.toThrow();
    expect((await db.mistakes.toArray()).map((m) => m.id)).toEqual(['keep-me']);
  });

  it('delete all data leaves every table empty', async () => {
    await db.mistakes.add(mistake);
    await db.topicProgress.add({ topicId: 'phy-units-si', status: 'revised', updatedAt: T0 });
    await saveTimerState(start(INITIAL_TIMER_STATE, T0, DEFAULT_TIMER_SETTINGS));
    await setLastExportAt(T0);

    await deleteAllData();

    expect(await db.mistakes.count()).toBe(0);
    expect(await db.topicProgress.count()).toBe(0);
    expect(await db.sessions.count()).toBe(0);
    expect(await db.kv.count()).toBe(0);
  });
});
