import { useState } from 'preact/hooks';
import { syllabus } from '../../content/syllabus';
import { indexTopics } from '../../domain/syllabus';
import {
  ERROR_TYPES,
  ERROR_TYPE_INFO,
  MAX_MARKS_LOST,
  MAX_TEXT,
  MAX_TOPICS,
  SOURCES,
  SOURCE_LABEL,
  validateForm,
  type FormErrors,
  type MistakeDraft,
  type MistakeForm as FormState,
} from '../../domain/mistakes';

const topicIndex = indexTopics(syllabus);
const knownTopicIds = new Set(topicIndex.keys());

interface Props {
  title: string;
  initial: FormState;
  onSave: (draft: MistakeDraft) => void;
  onCancel: () => void;
}

export function MistakeForm({ title, initial, onSave, onCancel }: Props) {
  const [form, setForm] = useState<FormState>(initial);
  // Errors only appear after the first Save attempt, not while typing.
  const [errors, setErrors] = useState<FormErrors>({});
  const [tried, setTried] = useState(false);

  function change(patch: Partial<FormState>) {
    const next = { ...form, ...patch };
    setForm(next);
    if (tried) {
      const result = validateForm(next, knownTopicIds);
      setErrors(result.ok ? {} : result.errors);
    }
  }

  function submit(e: Event) {
    e.preventDefault();
    setTried(true);
    const result = validateForm(form, knownTopicIds);
    if (result.ok) onSave(result.draft);
    else setErrors(result.errors);
  }

  const full = form.topicIds.length >= MAX_TOPICS;
  // Open the optional section straight away when editing a mistake that has extras.
  const hasExtras =
    initial.sourceDetail !== '' || initial.whatWentWrong !== '' || initial.fix !== '';

  return (
    <form class="mistake-form" onSubmit={submit} noValidate>
      <h2 class="screen-title">{title}</h2>

      <fieldset class="group">
        <legend>
          Topic <span class="muted">(1–{MAX_TOPICS})</span>
        </legend>
        {form.topicIds.length > 0 && (
          <ul class="chips">
            {form.topicIds.map((id) => (
              <li key={id} class="chip">
                {topicIndex.get(id)?.topic.name ?? id}
                <button
                  type="button"
                  aria-label={`Remove ${topicIndex.get(id)?.topic.name ?? id}`}
                  onClick={() => change({ topicIds: form.topicIds.filter((t) => t !== id) })}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <select
          class="full-select"
          value=""
          disabled={full}
          aria-label="Add a topic"
          onChange={(e) => {
            const id = e.currentTarget.value;
            if (id && !form.topicIds.includes(id)) change({ topicIds: [...form.topicIds, id] });
          }}
        >
          <option value="">{full ? `${MAX_TOPICS} topics picked` : '+ Add a topic…'}</option>
          {syllabus.subjects.flatMap((subject) =>
            subject.chapters.map((chapter) => (
              <optgroup key={chapter.id} label={`${subject.name} · ${chapter.name}`}>
                {chapter.topics.map((topic) => (
                  <option
                    key={topic.id}
                    value={topic.id}
                    disabled={form.topicIds.includes(topic.id)}
                  >
                    {topic.name}
                  </option>
                ))}
              </optgroup>
            )),
          )}
        </select>
        {errors.topicIds && <p class="error">{errors.topicIds}</p>}
      </fieldset>

      <fieldset class="group">
        <legend>What went wrong?</legend>
        <div class="choice-grid">
          {ERROR_TYPES.map((type) => (
            <label key={type} class="choice">
              <input
                type="radio"
                name="errorType"
                checked={form.errorType === type}
                onChange={() => change({ errorType: type })}
              />
              <span class="choice-label">{ERROR_TYPE_INFO[type].label}</span>
              <span class="choice-hint">{ERROR_TYPE_INFO[type].hint}</span>
            </label>
          ))}
        </div>
        {errors.errorType && <p class="error">{errors.errorType}</p>}
      </fieldset>

      <fieldset class="group">
        <legend>Source</legend>
        <div class="pills">
          {SOURCES.map((source) => (
            <label key={source} class="pill">
              <input
                type="radio"
                name="source"
                checked={form.source === source}
                onChange={() => change({ source })}
              />
              <span>{SOURCE_LABEL[source]}</span>
            </label>
          ))}
        </div>
        {errors.source && <p class="error">{errors.source}</p>}
      </fieldset>

      <details class="group extras" open={hasExtras}>
        <summary>More details (optional)</summary>

        <label class="field">
          <span class="field-label">Where exactly</span>
          <input
            type="text"
            maxLength={MAX_TEXT}
            placeholder="e.g. JEE Main 2024, 27 Jan Shift 1, Q12"
            value={form.sourceDetail}
            onInput={(e) => change({ sourceDetail: e.currentTarget.value })}
          />
        </label>

        <label class="field">
          <span class="field-label">What I did wrong</span>
          <textarea
            rows={2}
            maxLength={MAX_TEXT}
            placeholder="e.g. used v = u + at for 2D motion"
            value={form.whatWentWrong}
            onInput={(e) => change({ whatWentWrong: e.currentTarget.value })}
          />
        </label>

        <label class="field">
          <span class="field-label">The fix</span>
          <textarea
            rows={2}
            maxLength={MAX_TEXT}
            placeholder="e.g. split into x and y first"
            value={form.fix}
            onInput={(e) => change({ fix: e.currentTarget.value })}
          />
        </label>

        <label class="field field-narrow">
          <span class="field-label">Marks lost</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_MARKS_LOST}
            step={1}
            value={form.marksLost}
            onInput={(e) => change({ marksLost: e.currentTarget.valueAsNumber })}
          />
        </label>
        {errors.marksLost && <p class="error">{errors.marksLost}</p>}
        {(errors.sourceDetail || errors.whatWentWrong || errors.fix) && (
          <p class="error">Keep each note under {MAX_TEXT} characters.</p>
        )}
      </details>

      <div class="form-actions">
        <button type="submit" class="btn btn-primary">
          Save mistake
        </button>
        <button type="button" class="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
