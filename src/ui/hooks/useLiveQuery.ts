import { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';

/**
 * Runs a Dexie query and re-runs it whenever the tables it read change,
 * so the UI updates after any write without manual refreshing.
 * Returns undefined until the first result arrives.
 *
 * (dexie-react-hooks ships the same idea; this is ~15 lines, so we skip the
 * extra dependency and keep it readable.)
 */
export function useLiveQuery<T>(
  query: () => Promise<T>,
  deps: readonly unknown[] = [],
): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);

  useEffect(() => {
    const subscription = liveQuery(query).subscribe({
      // Wrapped in a function so a T that is itself a function isn't
      // mistaken for a state updater by setValue.
      next: (result) => setValue(() => result),
      error: (err: unknown) => console.error('liveQuery failed', err),
    });
    return () => subscription.unsubscribe();
    // `query` is deliberately left out of deps: callers pass inline functions,
    // which are new every render and would resubscribe forever. List the values
    // the query depends on in `deps` instead.
  }, deps);

  return value;
}
