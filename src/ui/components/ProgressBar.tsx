import { TOPIC_STATUSES, type ProgressSummary } from '../../domain/syllabus';

/** A bar split into one coloured segment per status, plus a percentage. */
export function ProgressBar({ summary, label }: { summary: ProgressSummary; label: string }) {
  const percent = Math.round(summary.score * 100);
  return (
    <div class="progress">
      <div
        class="progress-bar"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        {TOPIC_STATUSES.filter((s) => s !== 'not_started').map((status) => {
          const share = summary.total === 0 ? 0 : (summary.counts[status] / summary.total) * 100;
          return share > 0 ? (
            <span key={status} class={`seg seg-${status}`} style={{ width: `${share}%` }} />
          ) : null;
        })}
      </div>
      <span class="progress-pct">{percent}%</span>
    </div>
  );
}
