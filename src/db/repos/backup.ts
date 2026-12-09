import { db } from '../db';
import type { BackupData, BackupSettings } from '../../domain/backup';
import type { TimerSettings } from '../../domain/timer';

/** Everything worth keeping, read in one transaction so it's a consistent snapshot. */
export function readAllData(): Promise<BackupData> {
  return db.transaction('r', [db.topicProgress, db.sessions, db.mistakes, db.kv], async () => {
    const [topicProgress, sessions, mistakes, timerSettings, keepAwake] = await Promise.all([
      db.topicProgress.toArray(),
      db.sessions.toArray(),
      db.mistakes.toArray(),
      db.kv.get('timerSettings'),
      db.kv.get('keepAwake'),
    ]);
    const settings: BackupSettings = {};
    if (timerSettings) settings.timerSettings = timerSettings.value as TimerSettings;
    if (keepAwake) settings.keepAwake = keepAwake.value as boolean;
    return { topicProgress, sessions, mistakes, settings };
  });
}

/** Wipes everything this app stored in the database, as if freshly installed. */
export function deleteAllData(): Promise<void> {
  return db.transaction('rw', [db.topicProgress, db.sessions, db.mistakes, db.kv], async () => {
    await Promise.all([
      db.topicProgress.clear(),
      db.sessions.clear(),
      db.mistakes.clear(),
      db.kv.clear(),
    ]);
  });
}

/**
 * Replaces ALL data on this device with the backup's. One transaction: if
 * anything fails halfway, IndexedDB rolls back and the old data stays.
 * Any running timer is reset, since it belonged to the old data.
 */
export function replaceAllData(data: BackupData): Promise<void> {
  return db.transaction('rw', [db.topicProgress, db.sessions, db.mistakes, db.kv], async () => {
    await Promise.all([
      db.topicProgress.clear(),
      db.sessions.clear(),
      db.mistakes.clear(),
      db.kv.bulkDelete(['timerState', 'timerSettings', 'keepAwake']),
    ]);
    await db.topicProgress.bulkAdd(data.topicProgress);
    await db.sessions.bulkAdd(data.sessions);
    await db.mistakes.bulkAdd(data.mistakes);
    const { timerSettings, keepAwake } = data.settings;
    if (timerSettings) await db.kv.put({ key: 'timerSettings', value: timerSettings });
    if (keepAwake !== undefined) await db.kv.put({ key: 'keepAwake', value: keepAwake });
  });
}
