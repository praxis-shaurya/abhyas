import { useRegisterSW } from 'virtual:pwa-register/preact';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Registers the service worker (offline support) and shows a small bar when:
 *  - the app has just been saved for offline use (first visit), or
 *  - a newer version was downloaded and is waiting.
 * Reloading is safe: everything, including a running timer, is in IndexedDB.
 */
export function UpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // An installed app can stay open for days without a page load, which
      // is when browsers normally look for updates. So also check hourly.
      if (registration) setInterval(() => void registration.update(), HOUR_MS);
    },
  });

  if (needRefresh) {
    return (
      <div class="update-bar" role="status">
        <span>A new version of Abhyas is ready.</span>
        <button class="btn btn-small btn-primary" onClick={() => void updateServiceWorker(true)}>
          Reload
        </button>
        <button class="btn btn-small" onClick={() => setNeedRefresh(false)}>
          Later
        </button>
      </div>
    );
  }

  if (offlineReady) {
    return (
      <div class="update-bar" role="status">
        <span>Abhyas now works offline.</span>
        <button class="btn btn-small" onClick={() => setOfflineReady(false)}>
          OK
        </button>
      </div>
    );
  }

  return null;
}
