import { useEffect, useState } from 'preact/hooks';
import { syllabus } from '../../content/syllabus';
import { indexTopics } from '../../domain/syllabus';
import {
  finish,
  isDone,
  pause,
  phaseDurationMs,
  remainingMs,
  resume,
  start,
  stop,
  type Phase,
  type SessionRecord,
  type TimerSettings,
  type TimerState,
} from '../../domain/timer';
import { focusTotals, startOfLocalDay, startOfLocalWeek } from '../../domain/stats';
import { formatClock, formatDuration } from '../../domain/format';
import {
  getKeepAwake,
  getTimerSettings,
  getTimerState,
  saveTimerState,
  setKeepAwake,
} from '../../db/repos/kv';
import { addSession, sessionsSince } from '../../db/repos/sessions';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useNow } from '../hooks/useNow';
import { useWakeLock, wakeLockSupported } from '../hooks/useWakeLock';
import { playChime, prepareChime } from '../lib/chime';

const PHASE_LABEL: Record<Phase, string> = {
  focus: 'Focus',
  short_break: 'Short break',
  long_break: 'Long break',
};

const topicIndex = indexTopics(syllabus);

export function TimerScreen() {
  const [state, setState] = useState<TimerState | null>(null);
  const [settings, setSettings] = useState<TimerSettings | null>(null);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [keepAwake, setKeepAwakeState] = useState(false);

  // Load the saved timer once. If a phase was running when the app closed,
  // it carries on: endsAt is a timestamp, so no time was "lost".
  useEffect(() => {
    void Promise.all([getTimerState(), getTimerSettings(), getKeepAwake()]).then(
      ([saved, savedSettings, awake]) => {
        setState(saved);
        setSettings(savedSettings);
        setKeepAwakeState(awake);
        if (saved.status !== 'idle') setTopicId(saved.topicId);
      },
    );
  }, []);

  const running = state?.status === 'running';
  const now = useNow(running ? 250 : null);
  useWakeLock(keepAwake && running);

  /** Every change goes through here: show it, save it, log any session. */
  function update(next: TimerState, session: SessionRecord | null = null) {
    setState(next);
    void saveTimerState(next);
    if (session) void addSession(session);
  }

  // Time's up → log the session and move on. Also fires right after loading
  // if the phase ended while the app was closed (logged with its real end time).
  useEffect(() => {
    if (!state || !settings || !isDone(state, Date.now())) return;
    const result = finish(state, Date.now(), settings);
    update(result.state, result.session);
    playChime();
    navigator.vibrate?.([200, 100, 200]);
  }, [state, settings, now]);

  // Show the countdown in the browser tab title while running.
  const left = state && settings ? remainingMs(state, now, settings) : 0;
  useEffect(() => {
    if (state && state.status !== 'idle') {
      document.title = `${formatClock(left)} · ${PHASE_LABEL[state.phase]} – Abhyas`;
    } else {
      document.title = 'Abhyas';
    }
    return () => {
      document.title = 'Abhyas';
    };
  }, [state, left]);

  // Totals: one query for the whole week, filtered for today on screen.
  const weekStart = startOfLocalWeek(Date.now());
  const sessions = useLiveQuery(() => sessionsSince(weekStart), [weekStart]);

  if (!state || !settings) return <p class="muted">Loading…</p>;

  const planned =
    state.status === 'idle' ? phaseDurationMs(state.phase, settings) : state.plannedMs;
  const elapsedShare = planned === 0 ? 0 : 1 - left / planned;
  const totals = focusTotals(sessions ?? [], Date.now());
  const todayStart = startOfLocalDay(Date.now());
  const todaysFocus = (sessions ?? [])
    .filter((s) => s.phase === 'focus' && s.startedAt >= todayStart)
    .reverse();
  const cyclePosition = state.focusCount % settings.longBreakEvery;

  return (
    <section class="timer">
      <h2 class="screen-title">Timer</h2>

      <div class={`timer-card phase-${state.phase}`}>
        <p class="timer-phase">{PHASE_LABEL[state.phase]}</p>
        <p class="timer-clock" role="timer" aria-live="off">
          {formatClock(left)}
        </p>
        <div class="timer-track" aria-hidden="true">
          <span style={{ width: `${Math.min(100, elapsedShare * 100)}%` }} />
        </div>
        <p
          class="cycle"
          aria-label={`${cyclePosition} of ${settings.longBreakEvery} focus sessions before a long break`}
        >
          {Array.from({ length: settings.longBreakEvery }, (_, i) => (
            <span key={i} class={i < cyclePosition ? 'dot dot-done' : 'dot'} />
          ))}
        </p>

        {state.phase === 'focus' && (
          <label class="field">
            <span class="field-label">Studying</span>
            <select
              value={topicId ?? ''}
              disabled={state.status !== 'idle'}
              onChange={(e) => setTopicId(e.currentTarget.value || null)}
            >
              <option value="">No topic</option>
              {syllabus.subjects.flatMap((subject) =>
                subject.chapters.map((chapter) => (
                  <optgroup key={chapter.id} label={`${subject.name} · ${chapter.name}`}>
                    {chapter.topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name}
                      </option>
                    ))}
                  </optgroup>
                )),
              )}
            </select>
          </label>
        )}

        <div class="timer-buttons">
          {state.status === 'idle' && (
            <>
              <button
                class="btn btn-primary"
                onClick={() => {
                  prepareChime(); // unlock audio now, during the tap
                  update(
                    start(state, Date.now(), settings, state.phase === 'focus' ? topicId : null),
                  );
                }}
              >
                Start {state.phase === 'focus' ? 'focus' : 'break'}
              </button>
              {state.phase !== 'focus' && (
                <button
                  class="btn"
                  onClick={() =>
                    update({ status: 'idle', phase: 'focus', focusCount: state.focusCount })
                  }
                >
                  Skip break
                </button>
              )}
            </>
          )}
          {state.status === 'running' && (
            <button class="btn btn-primary" onClick={() => update(pause(state, Date.now()))}>
              Pause
            </button>
          )}
          {state.status === 'paused' && (
            <button class="btn btn-primary" onClick={() => update(resume(state, Date.now()))}>
              Resume
            </button>
          )}
          {state.status !== 'idle' && (
            <button
              class="btn"
              onClick={() => {
                const result = stop(state, Date.now(), settings);
                update(result.state, result.session);
              }}
            >
              Stop
            </button>
          )}
        </div>

        {wakeLockSupported && (
          <label class="check">
            <input
              type="checkbox"
              checked={keepAwake}
              onChange={(e) => {
                const on = e.currentTarget.checked;
                setKeepAwakeState(on);
                void setKeepAwake(on);
              }}
            />
            Keep screen on while the timer runs
          </label>
        )}
      </div>

      <div class="totals">
        <div>
          <span class="totals-value">{formatDuration(totals.todayMs)}</span>
          <span class="muted">today</span>
        </div>
        <div>
          <span class="totals-value">{formatDuration(totals.weekMs)}</span>
          <span class="muted">this week</span>
        </div>
      </div>

      {todaysFocus.length > 0 && (
        <>
          <h3 class="section-title">Today's focus sessions</h3>
          <ul class="session-list">
            {todaysFocus.map((s) => (
              <li key={s.id}>
                <span class="session-time">
                  {new Date(s.startedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span class="session-topic">
                  {(s.topicId && topicIndex.get(s.topicId)?.topic.name) ?? 'No topic'}
                </span>
                <span class="muted">
                  {formatDuration(s.focusedMs)}
                  {s.completed ? '' : ' · stopped'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
