import { useEffect, useState } from 'preact/hooks';

// Hash routing (#/timer) instead of real paths (/timer): GitHub Pages can't
// send unknown paths to index.html, so /abhyas/timer would 404 on refresh.
// The part after # never reaches the server, so every route always loads.

export const ROUTES = ['syllabus', 'mistakes', 'timer', 'settings'] as const;
export type Route = (typeof ROUTES)[number];

function readRoute(): Route {
  const name = window.location.hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'syllabus';
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
