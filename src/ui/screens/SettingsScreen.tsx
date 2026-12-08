import { useRef, useState } from 'preact/hooks';
import { syllabus } from '../../content/syllabus';
import {
  backupFileName,
  buildBackup,
  countBackup,
  parseBackup,
  type BackupCounts,
} from '../../domain/backup';
import { readAllData, replaceAllData } from '../../db/repos/backup';
import { getLastExportAt, setLastExportAt } from '../../db/repos/kv';
import { useLiveQuery } from '../hooks/useLiveQuery';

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

export function SettingsScreen() {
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
    <section>
      <h2 class="screen-title">Settings</h2>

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

        {message && (
          <p class={message.kind === 'error' ? 'notice notice-error' : 'notice'} role="status">
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}
