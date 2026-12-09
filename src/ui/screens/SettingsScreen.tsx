import { useEffect, useRef, useState } from 'preact/hooks';
import { syllabus } from '../../content/syllabus';
import {
  backupFileName,
  buildBackup,
  countBackup,
  parseBackup,
  type BackupCounts,
} from '../../domain/backup';
import {
  DEFAULT_TIMER_SETTINGS,
  TIMER_LIMITS,
  parseTimerSettings,
  timerSettingsToForm,
  type TimerSettings,
  type TimerSettingsForm,
} from '../../domain/timer';
import { deleteAllData, readAllData, replaceAllData } from '../../db/repos/backup';
import {
  getLastExportAt,
  getTimerSettings,
  setLastExportAt,
  setTimerSettings,
} from '../../db/repos/kv';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { getTheme, setTheme, type ThemeChoice } from '../lib/theme';

type Message = { kind: 'ok' | 'error'; text: string } | null;

const DAY_MS = 86_400_000;

function describeCounts(c: BackupCounts): string {
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return [
    count(c.mistakes, 'mistake', 'mistakes'),
    count(c.topics, 'topic status', 'topic statuses'),
    count(c.sessions, 'study session', 'study sessions'),
  ].join(', ');
}

function describeLastExport(ts: number | null, now: number): string {
  if (ts === null) return 'You have never exported a backup.';
  const days = Math.floor((now - ts) / DAY_MS);
  if (days === 0) return 'Last backup: today.';
  if (days === 1) return 'Last backup: yesterday.';
  return `Last backup: ${days} days ago.`;
}

function Notice({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p class={message.kind === 'error' ? 'notice notice-error' : 'notice'} role="status">
      {message.text}
    </p>
  );
}

export function SettingsScreen() {
  // Bumped after "Delete all data" so every section remounts and re-reads.
  const [generation, setGeneration] = useState(0);
  const [deleted, setDeleted] = useState(false);
  return (
    <section>
      <h2 class="screen-title">Settings</h2>
      {deleted && (
        <Notice
          message={{ kind: 'ok', text: 'All data deleted. Abhyas is back to a fresh start.' }}
        />
      )}
      <AppearanceSection key={`a${generation}`} />
      <TimerSection key={`t${generation}`} />
      <BackupSection key={`b${generation}`} />
      <DeleteSection
        key={`d${generation}`}
        onDeleted={() => {
          setGeneration((g) => g + 1);
          setDeleted(true);
          window.scrollTo(0, 0);
        }}
      />
    </section>
  );
}

// ---- Appearance ----

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function AppearanceSection() {
  const [theme, setThemeState] = useState(getTheme);
  return (
    <div class="setting-block">
      <h3 class="section-title">Appearance</h3>
      <div class="segmented" role="group" aria-label="Theme">
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={theme === t.value}
            onClick={() => {
              setTheme(t.value);
              setThemeState(t.value);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p class="muted">Auto follows your phone's light or dark mode.</p>
    </div>
  );
}

// ---- Timer lengths ----

const TIMER_FIELDS: { key: keyof TimerSettings; label: string; unit: string }[] = [
  { key: 'focusMin', label: 'Focus', unit: 'min' },
  { key: 'shortBreakMin', label: 'Short break', unit: 'min' },
  { key: 'longBreakMin', label: 'Long break', unit: 'min' },
  { key: 'longBreakEvery', label: 'Long break after', unit: 'sessions' },
];

function TimerSection() {
  const [form, setForm] = useState<TimerSettingsForm | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof TimerSettings, string>>>({});
  const [message, setMessage] = useState<Message>(null);

  useEffect(() => {
    void getTimerSettings().then((s) => setForm(timerSettingsToForm(s)));
  }, []);

  if (!form) return null;

  async function save(next: TimerSettingsForm) {
    const result = parseTimerSettings(next);
    if (!result.ok) {
      setErrors(result.errors);
      setMessage(null);
      return;
    }
    setErrors({});
    await setTimerSettings(result.settings);
    setMessage({ kind: 'ok', text: 'Saved. New lengths apply from the next session you start.' });
  }

  return (
    <form
      class="setting-block"
      // Our own per-field messages instead of the browser's popup.
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save(form);
      }}
    >
      <h3 class="section-title">Timer</h3>
      <div class="timer-fields">
        {TIMER_FIELDS.map(({ key, label, unit }) => (
          <label key={key} class="field">
            <span class="field-label">{label}</span>
            <span class="input-with-unit">
              <input
                type="number"
                inputMode="numeric"
                min={TIMER_LIMITS[key].min}
                max={TIMER_LIMITS[key].max}
                step={1}
                value={form[key]}
                aria-invalid={errors[key] ? true : undefined}
                onInput={(e) => {
                  setForm({ ...form, [key]: e.currentTarget.value });
                  setMessage(null);
                }}
              />
              <span class="muted">{unit}</span>
            </span>
            {errors[key] && <span class="error">{errors[key]}</span>}
          </label>
        ))}
      </div>
      <div class="setting-actions">
        <button class="btn btn-primary" type="submit">
          Save
        </button>
        <button
          class="btn"
          type="button"
          onClick={() => {
            const defaults = timerSettingsToForm(DEFAULT_TIMER_SETTINGS);
            setForm(defaults);
            void save(defaults);
          }}
        >
          Reset to 25 / 5 / 15
        </button>
      </div>
      <Notice message={message} />
    </form>
  );
}

// ---- Backup ----

function BackupSection() {
  // Wrapped in an object so "never exported" (null) is different from "still loading" (undefined).
  const lastExport = useLiveQuery(async () => ({ at: await getLastExportAt() }));
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function exportBackup() {
    setBusy(true);
    try {
      const now = Date.now();
      const backup = buildBackup(await readAllData(), now, syllabus.syllabusVersion);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = backupFileName(now);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      await setLastExportAt(now);
      setMessage({
        kind: 'ok',
        text: `Saved ${link.download} (${describeCounts(countBackup(backup.data))}). Keep it somewhere safe.`,
      });
    } catch {
      setMessage({ kind: 'error', text: 'Could not create the backup file. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function importBackup(file: File) {
    setBusy(true);
    try {
      const result = parseBackup(await file.text());
      if (!result.ok) {
        setMessage({ kind: 'error', text: result.error });
        return;
      }
      const { backup } = result;
      const when = new Date(backup.exportedAt).toLocaleDateString([], {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const ok = confirm(
        `Replace everything on this phone with the backup from ${when}?\n\n` +
          `It contains ${describeCounts(countBackup(backup.data))}.\n\n` +
          `Your current data will be deleted. If you're not sure, cancel and export a backup first.`,
      );
      if (!ok) return;
      await replaceAllData(backup.data);
      setMessage({ kind: 'ok', text: `Backup from ${when} restored.` });
    } catch {
      setMessage({ kind: 'error', text: 'Import failed. Your existing data was not changed.' });
    } finally {
      setBusy(false);
      // Clear the picker so choosing the same file again still triggers onChange.
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  return (
    <div class="setting-block">
      <h3 class="section-title">Backup</h3>
      <p class="muted">
        Your data is stored only on this phone. Export a backup now and then, and keep the file
        somewhere safe, like Google Drive or a chat with yourself.
      </p>
      {lastExport && <p class="last-export">{describeLastExport(lastExport.at, Date.now())}</p>}

      <div class="setting-actions">
        <button class="btn btn-primary" disabled={busy} onClick={() => void exportBackup()}>
          Export backup
        </button>
        <button class="btn" disabled={busy} onClick={() => fileInput.current?.click()}>
          Import backup
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) void importBackup(file);
          }}
        />
      </div>
      <Notice message={message} />
    </div>
  );
}

// ---- Delete all data ----

const CONFIRM_WORD = 'DELETE';

function DeleteSection({ onDeleted }: { onDeleted: () => void }) {
  // null = closed; otherwise the counts shown in the warning.
  const [counts, setCounts] = useState<BackupCounts | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function open() {
    setMessage(null);
    setTyped('');
    setCounts(countBackup(await readAllData()));
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await deleteAllData();
      setTheme('system');
      onDeleted(); // remounts this section too, so no state to reset here
    } catch {
      setMessage({ kind: 'error', text: 'Could not delete. Nothing was changed.' });
      setBusy(false);
    }
  }

  return (
    <div class="setting-block">
      <h3 class="section-title">Delete all data</h3>
      {counts === null ? (
        <div class="setting-actions">
          <button class="btn btn-danger" type="button" onClick={() => void open()}>
            Delete all data…
          </button>
        </div>
      ) : (
        <div class="danger-panel">
          <p>
            This permanently deletes {describeCounts(counts)}, your timer settings and theme from
            this phone. It can't be undone. Export a backup first if you might want it back.
          </p>
          <label class="field">
            <span class="field-label">Type {CONFIRM_WORD} to confirm</span>
            <input
              value={typed}
              autoCapitalize="characters"
              autoComplete="off"
              spellcheck={false}
              onInput={(e) => setTyped(e.currentTarget.value)}
            />
          </label>
          <div class="setting-actions">
            <button
              class="btn btn-danger-solid"
              type="button"
              disabled={busy || typed.trim().toUpperCase() !== CONFIRM_WORD}
              onClick={() => void confirmDelete()}
            >
              Delete everything
            </button>
            <button class="btn" type="button" onClick={() => setCounts(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <Notice message={message} />
    </div>
  );
}
