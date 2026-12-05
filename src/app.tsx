import { SyllabusScreen } from './ui/screens/SyllabusScreen';
import { TimerScreen } from './ui/screens/TimerScreen';
import { useHashRoute, type Route } from './ui/hooks/useHashRoute';

const NAV: { route: Route; label: string }[] = [
  { route: 'syllabus', label: 'Syllabus' },
  { route: 'timer', label: 'Timer' },
];

export function App() {
  const route = useHashRoute();

  return (
    <>
      <main class="shell">
        <header class="app-header">
          <h1>Abhyas</h1>
        </header>
        {route === 'timer' ? <TimerScreen /> : <SyllabusScreen />}
      </main>

      {/* Bottom bar: on a phone, the thumb reaches the bottom, not the top. */}
      <nav class="bottom-nav" aria-label="Main">
        {NAV.map((item) => (
          <a
            key={item.route}
            href={`#/${item.route}`}
            aria-current={route === item.route ? 'page' : undefined}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </>
  );
}
