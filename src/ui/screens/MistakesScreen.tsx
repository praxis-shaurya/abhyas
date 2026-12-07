import { useState } from 'preact/hooks';
import { syllabus } from '../../content/syllabus';
import { indexTopics } from '../../domain/syllabus';
import {
  EMPTY_FORM,
  ERROR_TYPES,
  ERROR_TYPE_INFO,
  SOURCE_LABEL,
  createMistake,
  editMistake,
  filterMistakes,
  marksLostByErrorType,
  setMistakeStatus,
  toForm,
  type ErrorType,
  type Mistake,
  type MistakeFilter,
  type MistakeStatus,
} from '../../domain/mistakes';
import { deleteMistake, listMistakes, saveMistake } from '../../db/repos/mistakes';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { MistakeForm } from './MistakeForm';

const topicIndex = indexTopics(syllabus);

type View = { mode: 'list' } | { mode: 'form'; editing: Mistake | null };

const STATUS_FILTERS: { value: MistakeFilter['status']; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'fixed', label: 'Fixed' },
  { value: 'all', label: 'All' },
];

export function MistakesScreen() {
  const mistakes = useLiveQuery(listMistakes);
  const [view, setView] = useState<View>({ mode: 'list' });
  const [filter, setFilter] = useState<MistakeFilter>({ status: 'open', errorType: 'all' });

  function openForm(editing: Mistake | null) {
    setView({ mode: 'form', editing });
    window.scrollTo(0, 0);
  }

  if (view.mode === 'form') {
    const { editing } = view;
    return (
      <MistakeForm
        title={editing ? 'Edit mistake' : 'Log a mistake'}
        initial={editing ? toForm(editing) : EMPTY_FORM}
        onCancel={() => setView({ mode: 'list' })}
        onSave={(draft) => {
          const now = Date.now();
          const saved = editing
            ? editMistake(editing, draft, now)
            : createMistake(draft, now, crypto.randomUUID());
          void saveMistake(saved);
          setView({ mode: 'list' });
        }}
      />
    );
  }

  if (!mistakes) return <p class="muted">Loading…</p>;

  const shown = filterMistakes(mistakes, filter);
  const worst = marksLostByErrorType(mistakes)[0];

  return (
    <section>
      <div class="screen-head">
        <h2 class="screen-title">Mistakes</h2>
        <button class="btn btn-primary" onClick={() => openForm(null)}>
          + Log a mistake
        </button>
      </div>

      {worst && (
        <p class="insight">
          Most marks lost to <strong>{ERROR_TYPE_INFO[worst.errorType].label}</strong>:{' '}
          {worst.marks} marks across {worst.count} open {worst.count === 1 ? 'mistake' : 'mistakes'}
          .
        </p>
      )}

      {mistakes.length === 0 ? (
        <p class="empty">
          No mistakes logged yet. Got a question wrong? Log it here. That's how Abhyas finds where
          your marks are going.
        </p>
      ) : (
        <>
          <div class="filters">
            <div class="segmented" role="group" aria-label="Show">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter.status === f.value}
                  onClick={() => setFilter({ ...filter, status: f.value })}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter by error type"
              value={filter.errorType}
              onChange={(e) =>
                setFilter({ ...filter, errorType: e.currentTarget.value as ErrorType | 'all' })
              }
            >
              <option value="all">All error types</option>
              {ERROR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ERROR_TYPE_INFO[t].label}
                </option>
              ))}
            </select>
          </div>

          {shown.length === 0 ? (
            <p class="empty">Nothing matches these filters.</p>
          ) : (
            <ul class="mistake-list">
              {shown.map((m) => (
                <MistakeCard key={m.id} mistake={m} onEdit={() => openForm(m)} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function MistakeCard({ mistake: m, onEdit }: { mistake: Mistake; onEdit: () => void }) {
  const toggleTo: MistakeStatus = m.status === 'open' ? 'fixed' : 'open';
  const topicNames = m.topicIds.map((id) => topicIndex.get(id)?.topic.name ?? id);

  return (
    <li class={`mistake-card status-${m.status}`}>
      <div class="mistake-top">
        <span class={`etype etype-${m.errorType}`}>{ERROR_TYPE_INFO[m.errorType].label}</span>
        <span class="muted marks">−{m.marksLost}</span>
      </div>
      <p class="mistake-topics">{topicNames.join(' · ')}</p>
      <p class="muted mistake-source">
        {SOURCE_LABEL[m.source]}
        {m.sourceDetail && `: ${m.sourceDetail}`} ·{' '}
        {new Date(m.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}
      </p>
      {m.whatWentWrong && (
        <p class="note">
          <span class="note-label">Wrong:</span> {m.whatWentWrong}
        </p>
      )}
      {m.fix && (
        <p class="note">
          <span class="note-label">Fix:</span> {m.fix}
        </p>
      )}
      <div class="card-actions">
        <button
          class="btn btn-small"
          onClick={() => void saveMistake(setMistakeStatus(m, toggleTo, Date.now()))}
        >
          {toggleTo === 'fixed' ? '✓ Mark fixed' : 'Reopen'}
        </button>
        <button class="btn btn-small" onClick={onEdit}>
          Edit
        </button>
        <button
          class="btn btn-small btn-danger"
          onClick={() => {
            if (confirm('Delete this mistake? This cannot be undone.')) void deleteMistake(m.id);
          }}
        >
          Delete
        </button>
      </div>
    </li>
  );
}
