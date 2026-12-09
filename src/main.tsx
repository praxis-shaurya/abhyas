import { render } from 'preact';
import { App } from './app';
import { applyTheme, getTheme } from './ui/lib/theme';
import './styles/base.css';

// index.html already set data-theme; this also fixes the top-bar colour.
applyTheme(getTheme());

const root = document.getElementById('app');
if (!root) throw new Error('#app element missing from index.html');

render(<App />, root);

// Ask the browser not to evict our IndexedDB data when the phone runs low on
// storage. Without this, "best-effort" storage can be silently cleared, and
// the user's whole mistake log with it. Chrome usually grants it to installed
// or frequently used sites; if it's refused, export/backup is the safety net.
void navigator.storage?.persist?.();
