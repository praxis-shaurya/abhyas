import { Dexie, type EntityTable } from 'dexie';
import type { TopicStatus } from '../domain/syllabus';

export interface TopicProgressRecord {
  topicId: string;
  status: TopicStatus;
  /** Epoch milliseconds (UTC). */
  updatedAt: number;
}

// Each `version(n)` describes the schema at that version. To add a table
// later (sessions, mistakes, ...), add `version(2).stores({...})` below and
// leave version 1 untouched: Dexie upgrades existing users' databases in place.
// In the stores() strings, only the first field (primary key) and fields we
// query by are listed. Other fields are stored but not indexed.
export const db = new Dexie('abhyas') as Dexie & {
  topicProgress: EntityTable<TopicProgressRecord, 'topicId'>;
};

db.version(1).stores({
  topicProgress: 'topicId',
});
