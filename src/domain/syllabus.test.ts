import { describe, expect, it } from 'vitest';
import {
  indexTopics,
  isTopicStatus,
  summarize,
  topicsOfSubject,
  type Syllabus,
  type TopicStatus,
} from './syllabus';
import { syllabus as realSyllabus } from '../content/syllabus';

const fixture: Syllabus = {
  schemaVersion: 1,
  syllabusVersion: '2026.1',
  subjects: [
    {
      id: 'phy',
      name: 'Physics',
      chapters: [
        {
          id: 'phy-a',
          name: 'A',
          topics: [
            { id: 'phy-a-1', name: 'A1', exams: ['main'] },
            { id: 'phy-a-2', name: 'A2', exams: ['main', 'advanced'] },
          ],
        },
        {
          id: 'phy-b',
          name: 'B',
          topics: [{ id: 'phy-b-1', name: 'B1', exams: ['advanced'] }],
        },
      ],
    },
  ],
};

const physics = fixture.subjects[0]!;

describe('summarize', () => {
  it('treats topics with no saved status as not started', () => {
    const result = summarize(topicsOfSubject(physics), new Map());
    expect(result.total).toBe(3);
    expect(result.counts.not_started).toBe(3);
    expect(result.score).toBe(0);
  });

  it('weights statuses evenly from 0 to 1', () => {
    const statuses = new Map<string, TopicStatus>([
      ['phy-a-1', 'confident'], // 1
      ['phy-a-2', 'learning'], // 1/3
      ['phy-b-1', 'revised'], // 2/3
    ]);
    const result = summarize(topicsOfSubject(physics), statuses);
    expect(result.counts).toEqual({ not_started: 0, learning: 1, revised: 1, confident: 1 });
    expect(result.score).toBeCloseTo(2 / 3);
  });

  it('ignores saved statuses for topics outside the given list', () => {
    // e.g. a topic that was removed from the syllabus but is still in the DB
    const statuses = new Map<string, TopicStatus>([['phy-gone', 'confident']]);
    const chapterA = physics.chapters[0]!;
    expect(summarize(chapterA.topics, statuses).score).toBe(0);
  });

  it('returns score 0, not NaN, for an empty list', () => {
    expect(summarize([], new Map()).score).toBe(0);
  });
});

describe('indexTopics', () => {
  it('finds each topic with its chapter and subject', () => {
    const where = indexTopics(fixture).get('phy-b-1');
    expect(where?.chapter.id).toBe('phy-b');
    expect(where?.subject.id).toBe('phy');
  });

  it('indexes every topic in the real syllabus', () => {
    const all = realSyllabus.subjects.flatMap(topicsOfSubject);
    expect(indexTopics(realSyllabus).size).toBe(all.length);
  });
});

describe('isTopicStatus', () => {
  it('accepts known statuses and rejects anything else', () => {
    expect(isTopicStatus('revised')).toBe(true);
    expect(isTopicStatus('done')).toBe(false);
    expect(isTopicStatus(undefined)).toBe(false);
  });
});
