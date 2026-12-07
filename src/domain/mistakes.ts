// Mistake notebook: types, validation and pure helpers. No DOM, no database.
//
// Design (approved 2026-12-07): 3 required fields (topics, error type,
// source) so logging takes ~15 seconds on a phone; everything else optional.

export const ERROR_TYPES = [
  'concept_gap',
  'forgot_formula',
  'wrong_approach',
  'calculation_slip',
  'misread_question',
  'time_pressure',
] as const;
export type ErrorType = (typeof ERROR_TYPES)[number];

/** Label + one-line definition, so two people would tag the same mistake the same way. */
export const ERROR_TYPE_INFO: Record<ErrorType, { label: string; hint: string }> = {
  concept_gap: { label: 'Concept gap', hint: "Didn't understand the idea itself" },
  forgot_formula: { label: 'Forgot formula', hint: "Knew the idea, couldn't recall the formula" },
  wrong_approach: { label: 'Wrong approach', hint: 'Knew the concept, chose the wrong method' },
  calculation_slip: {
    label: 'Calculation slip',
    hint: 'Arithmetic, algebra, sign or unit mistake',
  },
  misread_question: { label: 'Misread question', hint: 'Missed a word or condition' },
  time_pressure: { label: 'Time pressure', hint: 'Rushed, guessed, or ran out of time' },
};

export const SOURCES = ['pyq', 'mock_test', 'coaching_module', 'book', 'other'] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABEL: Record<Source, string> = {
  pyq: 'PYQ',
  mock_test: 'Mock test',
  coaching_module: 'Coaching module',
  book: 'Book',
  other: 'Other',
};

export type MistakeStatus = 'open' | 'fixed';

export interface Mistake {
  /** Random UUID, so backups from two phones can merge without clashes. */
  id: string;
  /** 1–3 syllabus topic IDs. */
  topicIds: string[];
  errorType: ErrorType;
  source: Source;
  /** e.g. "JEE Main 2024, 27 Jan Shift 1, Q12". Empty string if not given. */
  sourceDetail: string;
  whatWentWrong: string;
  fix: string;
  marksLost: number;
  status: MistakeStatus;
  createdAt: number;
  updatedAt: number;
  fixedAt: number | null;
  /** v0.3: ID of the question in data/pyq-index.json. Always null for now. */
  pyqRef: string | null;
  /** v0.2: ID of a lecture segment in data/lectures.json. Always null for now. */
  lectureRef: string | null;
}

/** The fields a person fills in on the form. */
export type MistakeDraft = Pick<
  Mistake,
  'topicIds' | 'errorType' | 'source' | 'sourceDetail' | 'whatWentWrong' | 'fix' | 'marksLost'
>;

/** What the form holds while typing: required choices may still be missing. */
export interface MistakeForm {
  topicIds: string[];
  errorType: ErrorType | null;
  source: Source | null;
  sourceDetail: string;
  whatWentWrong: string;
  fix: string;
  marksLost: number;
}

export const MAX_TOPICS = 3;
export const MAX_TEXT = 500;
export const DEFAULT_MARKS_LOST = 4;
/** JEE Advanced can deduct 2 on top of a 4-mark question, so allow a little headroom. */
export const MAX_MARKS_LOST = 10;

export const EMPTY_FORM: MistakeForm = {
  topicIds: [],
  errorType: null,
  source: null,
  sourceDetail: '',
  whatWentWrong: '',
  fix: '',
  marksLost: DEFAULT_MARKS_LOST,
};

export type FormErrors = Partial<Record<keyof MistakeForm, string>>;

export type ValidationResult =
  { ok: true; draft: MistakeDraft } | { ok: false; errors: FormErrors };

/**
 * Checks the form and, if valid, returns a clean draft (text trimmed).
 * `knownTopicIds` is every topic in the syllabus, so a mistake can never
 * point at a topic that doesn't exist.
 */
export function validateForm(
  form: MistakeForm,
  knownTopicIds: ReadonlySet<string>,
): ValidationResult {
  const errors: FormErrors = {};
  const topicIds = [...new Set(form.topicIds)];

  if (topicIds.length === 0) errors.topicIds = 'Pick at least one topic.';
  else if (topicIds.length > MAX_TOPICS) errors.topicIds = `Pick at most ${MAX_TOPICS} topics.`;
  else if (topicIds.some((id) => !knownTopicIds.has(id))) errors.topicIds = 'Unknown topic.';

  if (form.errorType === null || !ERROR_TYPES.includes(form.errorType))
    errors.errorType = 'Pick what went wrong.';
  if (form.source === null || !SOURCES.includes(form.source)) errors.source = 'Pick a source.';

  if (!Number.isInteger(form.marksLost) || form.marksLost < 0 || form.marksLost > MAX_MARKS_LOST)
    errors.marksLost = `Marks lost must be a whole number from 0 to ${MAX_MARKS_LOST}.`;

  const text = {
    sourceDetail: form.sourceDetail.trim(),
    whatWentWrong: form.whatWentWrong.trim(),
    fix: form.fix.trim(),
  };
  for (const [field, value] of Object.entries(text) as [keyof typeof text, string][]) {
    if (value.length > MAX_TEXT) errors[field] = `Keep this under ${MAX_TEXT} characters.`;
  }

  if (Object.keys(errors).length > 0 || form.errorType === null || form.source === null) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    draft: {
      topicIds,
      errorType: form.errorType,
      source: form.source,
      marksLost: form.marksLost,
      ...text,
    },
  };
}

export function createMistake(draft: MistakeDraft, now: number, id: string): Mistake {
  return {
    id,
    ...draft,
    status: 'open',
    createdAt: now,
    updatedAt: now,
    fixedAt: null,
    pyqRef: null,
    lectureRef: null,
  };
}

/** Applies edited form fields; keeps id, status and creation time. */
export function editMistake(mistake: Mistake, draft: MistakeDraft, now: number): Mistake {
  return { ...mistake, ...draft, updatedAt: now };
}

export function setMistakeStatus(mistake: Mistake, status: MistakeStatus, now: number): Mistake {
  if (mistake.status === status) return mistake;
  return { ...mistake, status, updatedAt: now, fixedAt: status === 'fixed' ? now : null };
}

/** Turns a saved mistake back into form fields, for editing. */
export function toForm(mistake: Mistake): MistakeForm {
  const { topicIds, errorType, source, sourceDetail, whatWentWrong, fix, marksLost } = mistake;
  return {
    topicIds: [...topicIds],
    errorType,
    source,
    sourceDetail,
    whatWentWrong,
    fix,
    marksLost,
  };
}

export interface MistakeFilter {
  status: MistakeStatus | 'all';
  errorType: ErrorType | 'all';
}

export function filterMistakes(mistakes: readonly Mistake[], filter: MistakeFilter): Mistake[] {
  return mistakes.filter(
    (m) =>
      (filter.status === 'all' || m.status === filter.status) &&
      (filter.errorType === 'all' || m.errorType === filter.errorType),
  );
}

/**
 * Marks lost per error type across OPEN mistakes, biggest first. The first
 * entry answers "where am I losing the most marks?".
 */
export function marksLostByErrorType(
  mistakes: readonly Mistake[],
): { errorType: ErrorType; marks: number; count: number }[] {
  const totals = new Map<ErrorType, { marks: number; count: number }>();
  for (const m of mistakes) {
    if (m.status !== 'open') continue;
    const t = totals.get(m.errorType) ?? { marks: 0, count: 0 };
    t.marks += m.marksLost;
    t.count += 1;
    totals.set(m.errorType, t);
  }
  return [...totals.entries()]
    .map(([errorType, t]) => ({ errorType, ...t }))
    .sort((a, b) => b.marks - a.marks || b.count - a.count);
}
