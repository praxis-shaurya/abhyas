import { db } from '../db';
import type { Mistake } from '../../domain/mistakes';

/** All mistakes, newest first. */
export function listMistakes(): Promise<Mistake[]> {
  return db.mistakes.orderBy('createdAt').reverse().toArray();
}

/** Inserts or replaces a mistake (same id = update). */
export async function saveMistake(mistake: Mistake): Promise<void> {
  await db.mistakes.put(mistake);
}

export async function deleteMistake(id: string): Promise<void> {
  await db.mistakes.delete(id);
}
