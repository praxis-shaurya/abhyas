import { MistakesScreen } from './ui/screens/MistakesScreen';
import { SettingsScreen } from './ui/screens/SettingsScreen';
import { SyllabusScreen } from './ui/screens/SyllabusScreen';
import { TimerScreen } from './ui/screens/TimerScreen';
import { UpdatePrompt } from './ui/components/UpdatePrompt';
import { useHashRoute, type Route } from './ui/hooks/useHashRoute';

const NAV: { route: Route; label: string }[] = [
  { route: 'syllabus', label: 'Syllabus' },
  { route: 'mistakes', label: 'Mistakes' },
  { route: 'timer', label: 'Timer' },
  { route: 'settings', label: 'Settings' },
];

const SCREENS: Record<Route, () => preact.JSX.Element> = {
  syllabus: SyllabusScreen,
  mistakes: MistakesScreen,
  timer: TimerScreen,
  settings: SettingsScreen,
};

export function App() {
  const route = useHashRoute();
  const Screen = SCREENS[route];

  return (
    <>
      <main class="shell">
        <header class="app-header">
          <h1>Abhyas</h1>
        </header>
        <Screen />
      </main>

      <UpdatePrompt />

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
