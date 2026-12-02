import raw from '../../data/syllabus.json';
import type { Syllabus } from '../domain/syllabus';

// TypeScript infers JSON imports loosely (e.g. `exams: string[]`, not
// `Exam[]`), so we assert the precise type here. That's safe because CI runs
// `npm run validate:content`, which checks this file against its JSON schema
// before any build can ship.
export const syllabus = raw as Syllabus;
