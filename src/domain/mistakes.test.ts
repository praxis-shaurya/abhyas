import { describe, expect, it } from 'vitest';
import {
  EMPTY_FORM,
  createMistake,
  editMistake,
  filterMistakes,
  marksLostByErrorType,
  setMistakeStatus,
  toForm,
  validateForm,
  type Mistake,
  type MistakeDraft,
  type MistakeForm,
} from './mistakes';

const KNOWN = new Set(['phy-a', 'phy-b', 'phy-c', 'phy-d']);
const T0 = 1_700_000_000_000;

const validForm: MistakeForm = {
  ...EMPTY_FORM,
  topicIds: ['phy-a'],
  errorType: 'calculation_slip',
  source: 'pyq',
};

const draft: MistakeDraft = {
  topicIds: ['phy-a'],
  errorType: 'calculation_slip',
  source: 'pyq',
  sourceDetail: '',
  whatWentWrong: '',
  fix: '',
  marksLost: 4,
};

describe('validateForm', () => {
  it('accepts the 3 required choices with everything else left blank', () => {
    expect(validateForm(validForm, KNOWN)).toEqual({ ok: true, draft });
  });

  it('reports every missing required choice at once', () => {
    const result = validateForm(EMPTY_FORM, KNOWN);
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(Object.keys(result.errors).sort()).toEqual(['errorType', 'source', 'topicIds']);
  });

  it('allows 1 to 3 topics, and drops duplicates', () => {
    const four = validateForm(
      { ...validForm, topicIds: ['phy-a', 'phy-b', 'phy-c', 'phy-d'] },
      KNOWN,
    );
    expect(four.ok).toBe(false);
    const dupes = validateForm({ ...validForm, topicIds: ['phy-a', 'phy-a'] }, KNOWN);
    expect(dupes.ok && dupes.draft.topicIds).toEqual(['phy-a']);
  });

  it('rejects topics that are not in the syllabus', () => {
    const result = validateForm({ ...validForm, topicIds: ['phy-gone'] }, KNOWN);
    expect(result.ok).toBe(false);
  });

  it('trims text fields', () => {
    const result = validateForm({ ...validForm, fix: '  split into x and y  ' }, KNOWN);
    expect(result.ok && result.draft.fix).toBe('split into x and y');
  });

  it('rejects text over 500 characters', () => {
    const result = validateForm({ ...validForm, whatWentWrong: 'x'.repeat(501) }, KNOWN);
    expect(result.ok).toBe(false);
  });

  it('accepts whole-number marks from 0 to 10 only', () => {
    expect(validateForm({ ...validForm, marksLost: 0 }, KNOWN).ok).toBe(true);
    expect(validateForm({ ...validForm, marksLost: 5 }, KNOWN).ok).toBe(true);
    expect(validateForm({ ...validForm, marksLost: -1 }, KNOWN).ok).toBe(false);
    expect(validateForm({ ...validForm, marksLost: 2.5 }, KNOWN).ok).toBe(false);
    expect(validateForm({ ...validForm, marksLost: 11 }, KNOWN).ok).toBe(false);
  });
});

describe('creating and changing mistakes', () => {
  const mistake = createMistake(draft, T0, 'id-1');

  it('starts open, with empty slots for future lecture and PYQ links', () => {
    expect(mistake).toMatchObject({
      id: 'id-1',
      status: 'open',
      createdAt: T0,
      updatedAt: T0,
      fixedAt: null,
      pyqRef: null,
      lectureRef: null,
    });
  });

  it('keeps id, status and creation time when edited', () => {
    const edited = editMistake(mistake, { ...draft, errorType: 'concept_gap' }, T0 + 1000);
    expect(edited).toMatchObject({
      id: 'id-1',
      createdAt: T0,
      updatedAt: T0 + 1000,
      status: 'open',
    });
    expect(edited.errorType).toBe('concept_gap');
  });

  it('records when a mistake was fixed, and clears it if reopened', () => {
    const fixed = setMistakeStatus(mistake, 'fixed', T0 + 5000);
    expect(fixed).toMatchObject({ status: 'fixed', fixedAt: T0 + 5000 });
    expect(setMistakeStatus(fixed, 'open', T0 + 9000).fixedAt).toBeNull();
  });

  it('round-trips through the form for editing', () => {
    expect(validateForm(toForm(mistake), KNOWN)).toEqual({ ok: true, draft });
  });
});

describe('filtering and totals', () => {
  const m = (
    id: string,
    errorType: Mistake['errorType'],
    marksLost: number,
    fixed = false,
  ): Mistake => {
    const base = createMistake({ ...draft, errorType, marksLost }, T0, id);
    return fixed ? setMistakeStatus(base, 'fixed', T0) : base;
  };
  const list = [
    m('1', 'calculation_slip', 4),
    m('2', 'calculation_slip', 5),
    m('3', 'concept_gap', 4),
    m('4', 'concept_gap', 4, true),
  ];

  it('filters by status and error type', () => {
    expect(filterMistakes(list, { status: 'open', errorType: 'all' })).toHaveLength(3);
    expect(filterMistakes(list, { status: 'all', errorType: 'concept_gap' })).toHaveLength(2);
    expect(filterMistakes(list, { status: 'fixed', errorType: 'calculation_slip' })).toHaveLength(
      0,
    );
  });

  it('ranks error types by marks lost on open mistakes', () => {
    expect(marksLostByErrorType(list)).toEqual([
      { errorType: 'calculation_slip', marks: 9, count: 2 },
      { errorType: 'concept_gap', marks: 4, count: 1 },
    ]);
  });
});
