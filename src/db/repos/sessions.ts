import { db, type SessionRow } from '../db';
import type { SessionRecord } from '../../domain/timer';

export async function addSession(session: SessionRecord): Promise<void> {
  await db.sessions.add({ id: crypto.randomUUID(), ...session });
}

/** Sessions that started at or after `since`, oldest first. */
export function sessionsSince(since: number): Promise<SessionRow[]> {
  return db.sessions.where('startedAt').aboveOrEqual(since).sortBy('startedAt');
}
