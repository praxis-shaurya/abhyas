import { Dexie, type EntityTable } from 'dexie';
import type { TopicStatus } from '../domain/syllabus';
import type { SessionRecord } from '../domain/timer';
import type { Mistake } from '../domain/mistakes';

export interface TopicProgressRecord {
  topicId: string;
  status: TopicStatus;
  /** Epoch milliseconds (UTC). */
  updatedAt: number;
}

/** A timer session in the log. `id` is a random UUID so backups can merge safely. */
export interface SessionRow extends SessionRecord {
  id: string;
}

/** Small app-wide values (timer settings, the running timer) stored by key. */
export interface KvRow {
  key: string;
  value: unknown;
}

// Each `version(n)` describes the schema at that version. To add a table,
// add a new version below and leave the old ones untouched: Dexie upgrades
// existing users' databases in place.
// In the stores() strings, only the first field (primary key) and fields we
// query by are listed. Other fields are stored but not indexed.
export const db = new Dexie('abhyas') as Dexie & {
  topicProgress: EntityTable<TopicProgressRecord, 'topicId'>;
  sessions: EntityTable<SessionRow, 'id'>;
  kv: EntityTable<KvRow, 'key'>;
  mistakes: EntityTable<Mistake, 'id'>;
};

db.version(1).stores({
  topicProgress: 'topicId',
});

// v2: Pomodoro session log (queried by start time) and key-value settings.
db.version(2).stores({
  sessions: 'id, startedAt',
  kv: 'key',
});

// v3: mistake notebook. `*topicIds` is a multi-entry index: a mistake tagged
// with 3 topics can be found by any one of them (needed for v0.4 analytics).
db.version(3).stores({
  mistakes: 'id, createdAt, status, errorType, *topicIds',
});
