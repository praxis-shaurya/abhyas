// Syllabus types and pure helpers. No DOM, no database: everything here is
// plain data in, plain data out, so it can be unit-tested in milliseconds.

export type Exam = 'main' | 'advanced';

export interface Topic {
  id: string;
  name: string;
  exams: Exam[];
}

export interface Chapter {
  id: string;
  name: string;
  topics: Topic[];
}

export interface Subject {
  id: 'phy' | 'chem' | 'math';
  name: string;
  chapters: Chapter[];
}

export interface Syllabus {
  schemaVersion: 1;
  syllabusVersion: string;
  subjects: Subject[];
}

/** Ordered from least to most prepared. The order matters: see STATUS_WEIGHT. */
export const TOPIC_STATUSES = ['not_started', 'learning', 'revised', 'confident'] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number];

export const STATUS_LABEL: Record<TopicStatus, string> = {
  not_started: 'Not started',
  learning: 'Learning',
  revised: 'Revised',
  confident: 'Confident',
};

/**
 * How much each status counts toward a chapter's "prepared" score.
 * Evenly spaced on purpose: any other split would be a made-up claim about
 * how much revising is worth compared to learning.
 */
const STATUS_WEIGHT: Record<TopicStatus, number> = {
  not_started: 0,
  learning: 1 / 3,
  revised: 2 / 3,
  confident: 1,
};

/** One saved topic status, as stored and as written to backups. */
export interface TopicProgress {
  topicId: string;
  status: TopicStatus;
  /** Epoch milliseconds (UTC). */
  updatedAt: number;
}

/** topicId → status. Topics missing from the map count as not started. */
export type StatusMap = ReadonlyMap<string, TopicStatus>;

export interface ProgressSummary {
  total: number;
  counts: Record<TopicStatus, number>;
  /** 0–1. Weighted average of topic statuses. */
  score: number;
}

export function summarize(topics: readonly Topic[], statuses: StatusMap): ProgressSummary {
  const counts: Record<TopicStatus, number> = {
    not_started: 0,
    learning: 0,
    revised: 0,
    confident: 0,
  };
  let weighted = 0;
  for (const topic of topics) {
    const status = statuses.get(topic.id) ?? 'not_started';
    counts[status] += 1;
    weighted += STATUS_WEIGHT[status];
  }
  return {
    total: topics.length,
    counts,
    score: topics.length === 0 ? 0 : weighted / topics.length,
  };
}

export function topicsOfSubject(subject: Subject): Topic[] {
  return subject.chapters.flatMap((chapter) => chapter.topics);
}

export interface TopicLocation {
  topic: Topic;
  chapter: Chapter;
  subject: Subject;
}

/**
 * Builds a topicId → location lookup. The mistake notebook and timer store
 * only topic IDs, and use this to show "Physics › Kinematics › Projectile".
 */
export function indexTopics(syllabus: Syllabus): Map<string, TopicLocation> {
  const index = new Map<string, TopicLocation>();
  for (const subject of syllabus.subjects) {
    for (const chapter of subject.chapters) {
      for (const topic of chapter.topics) {
        index.set(topic.id, { topic, chapter, subject });
      }
    }
  }
  return index;
}

export function isTopicStatus(value: unknown): value is TopicStatus {
  return typeof value === 'string' && (TOPIC_STATUSES as readonly string[]).includes(value);
}
