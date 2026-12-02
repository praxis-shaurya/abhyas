import { db } from '../db';
import type { StatusMap, TopicStatus } from '../../domain/syllabus';

// The only place that reads or writes the topicProgress table. UI code calls
// these functions instead of touching Dexie directly, so a storage change
// later means editing one file.

export async function getStatusMap(): Promise<StatusMap> {
  const rows = await db.topicProgress.toArray();
  return new Map(rows.map((row) => [row.topicId, row.status]));
}

export async function setTopicStatus(topicId: string, status: TopicStatus): Promise<void> {
  // Rows are kept even when set back to "not_started": a topic ID that later
  // disappears from the syllabus still survives in backups instead of being lost.
  await db.topicProgress.put({ topicId, status, updatedAt: Date.now() });
}
