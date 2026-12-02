import { syllabus } from '../../content/syllabus';
import {
  STATUS_LABEL,
  TOPIC_STATUSES,
  isTopicStatus,
  summarize,
  topicsOfSubject,
  type StatusMap,
  type Topic,
} from '../../domain/syllabus';
import { getStatusMap, setTopicStatus } from '../../db/repos/topicProgress';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { ProgressBar } from '../components/ProgressBar';

const EXAM_BADGE = { main: 'Main', advanced: 'Adv' } as const;

export function SyllabusScreen() {
  const statuses = useLiveQuery(getStatusMap);
  if (!statuses) return <p class="muted">Loading…</p>;

  return (
    <section>
      <h2 class="screen-title">Syllabus</h2>
      {syllabus.subjects.map((subject) => (
        <div key={subject.id} class="subject">
          <div class="subject-head">
            <h3>{subject.name}</h3>
            <ProgressBar
              summary={summarize(topicsOfSubject(subject), statuses)}
              label={`${subject.name} progress`}
            />
          </div>

          {subject.chapters.map((chapter) => {
            const summary = summarize(chapter.topics, statuses);
            const done = summary.counts.revised + summary.counts.confident;
            return (
              <details key={chapter.id} class="chapter">
                <summary>
                  <span class="chapter-name">{chapter.name}</span>
                  <span class="muted chapter-count">
                    {done}/{summary.total} revised
                  </span>
                  <ProgressBar summary={summary} label={`${chapter.name} progress`} />
                </summary>
                <ul class="topics">
                  {chapter.topics.map((topic) => (
                    <TopicRow key={topic.id} topic={topic} statuses={statuses} />
                  ))}
                </ul>
              </details>
            );
          })}
        </div>
      ))}
    </section>
  );
}

function TopicRow({ topic, statuses }: { topic: Topic; statuses: StatusMap }) {
  const status = statuses.get(topic.id) ?? 'not_started';
  const selectId = `status-${topic.id}`;

  return (
    <li class="topic">
      <label for={selectId} class="topic-name">
        {topic.name}
        <span class="badges">
          {topic.exams.map((exam) => (
            <span key={exam} class={`badge badge-${exam}`}>
              {EXAM_BADGE[exam]}
            </span>
          ))}
        </span>
      </label>
      {/* A native <select>: on Android it opens the system picker, which is
          large, accessible and costs us zero code. */}
      <select
        id={selectId}
        class={`status status-${status}`}
        value={status}
        onChange={(e) => {
          const next = e.currentTarget.value;
          if (isTopicStatus(next)) void setTopicStatus(topic.id, next);
        }}
      >
        {TOPIC_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
    </li>
  );
}
