# Abhyas

A free, open-source study companion for JEE aspirants. It runs entirely on your phone: no account, no server, no tracking.

**Open it:** https://praxis-shaurya.github.io/abhyas/

<p>
  <img src="docs/screenshots/syllabus.png" alt="Syllabus tracker" width="200" />
  <img src="docs/screenshots/mistakes.png" alt="Mistake notebook" width="200" />
  <img src="docs/screenshots/log-mistake.png" alt="Logging a mistake" width="200" />
  <img src="docs/screenshots/timer.png" alt="Pomodoro timer" width="200" />
</p>

## The idea: a closed learning loop

Most students solve a question, get it wrong, check the answer, and move on. The same mistake comes back in the exam. Abhyas is built around closing that loop:

1. **Solve** a previous-year question (PYQ).
2. **Log the mistake** with _why_ it happened: concept gap, wrong approach, calculation slip, and so on.
3. **Jump to the lecture**: the exact timestamp in a free YouTube lecture that covers that concept.
4. **Re-test** it after 3, 7 and 21 days.
5. **See where your marks go**: which error types and topics cost you the most.

v0.1 covers steps 2 and 5 in a simple form, plus the basics around them. Steps 1, 3 and 4 come in the next versions (see the [roadmap](#roadmap)).

## What's in v0.1

- **Syllabus tracker**: every topic marked Not started, Learning, Revised or Confident, with progress per chapter and subject. Topics are tagged JEE Main and/or Advanced.
- **Mistake notebook**: log a mistake against 1–3 topics, with error type, source (PYQ, mock test, coaching module, book), what went wrong and the fix. Filter by open/fixed and error type; see which error type costs you the most marks.
- **Pomodoro timer**: focus and break cycles that stay correct when the phone is locked or the tab is in the background, optional keep-screen-on, focus totals for today and this week, and a list of today's sessions by topic.
- **Backup**: export everything to one JSON file and import it on another phone. A broken or wrong file is rejected without touching your data.
- **Settings**: light, dark or follow-the-phone theme; timer lengths; delete all data.
- **Works offline** and can be installed like an app.

Only Physics (4 chapters) is included so far. More chapters and subjects are welcome as [contributions](CONTRIBUTING.md).

## Your data

Everything you enter is stored in your browser's IndexedDB, on your phone only. Nothing is sent anywhere. The flip side: if you clear the browser's site data or lose the phone, it's gone. Use **Settings → Export backup** now and then.

## Install on your phone

1. Open https://praxis-shaurya.github.io/abhyas/ in Chrome on Android.
2. Tap the **⋮** menu, then **Install app** (on some phones: **Add to Home screen**).

It then opens like a normal app and works without internet. When a new version is published, a bar at the bottom offers to reload.

On iPhone, open the link in Safari and use **Share → Add to Home Screen** (not tested on iPhone yet; reports welcome).

## Run it locally

Needs [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Then open http://localhost:5173/abhyas/.

| Command                    | What it does                                             |
| -------------------------- | -------------------------------------------------------- |
| `npm run dev`              | Dev server with live reload                              |
| `npm test`                 | Unit tests (Vitest)                                      |
| `npm run typecheck`        | TypeScript check                                         |
| `npm run validate:content` | Checks `data/*.json` against the schemas in `schemas/`   |
| `npm run format`           | Formats everything with Prettier                         |
| `npm run build`            | Production build into `dist/`                            |
| `npm run preview`          | Serves `dist/` locally, to test the offline/install part |

The offline service worker only runs in the production build, so test it with `npm run build && npm run preview`.

### How the code is organised

```
data/          Syllabus content (JSON), editable by contributors
schemas/       JSON schemas for data/
scripts/       Content validation (runs in CI)
src/domain/    Pure logic: timer, mistakes, backup, stats. No browser APIs, fully unit-tested
src/db/        IndexedDB tables (Dexie) and one small module per table
src/ui/        Preact screens, hooks and components
```

Built with [Preact](https://preactjs.com/), [Dexie](https://dexie.org/), [Vite](https://vite.dev/) and [vite-plugin-pwa](https://vite-pwa-org.netlify.app/). The whole app is about 50 KB gzipped.

## Deploy your own copy

Every push to `main` runs the checks and publishes to GitHub Pages ([`deploy.yml`](.github/workflows/deploy.yml)). Pull requests run the same checks without publishing ([`ci.yml`](.github/workflows/ci.yml)).

For a fork:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. If your repo isn't named `abhyas`, change `base` in [`vite.config.ts`](vite.config.ts) to `/<your-repo-name>/`.

## Roadmap

| Version | Scope                                                                                     | Status  |
| ------- | ----------------------------------------------------------------------------------------- | ------- |
| v0.1    | Syllabus tracker, Pomodoro timer, mistake notebook, backup, settings, offline             | Done    |
| v0.2    | Lecture index: syllabus topics → timestamped free YouTube lectures, opened from a mistake | Next    |
| v0.3    | PYQ import: you load the official NTA papers yourself; practice mode and answer checking  | Planned |
| v0.4    | Spaced re-tests (3/7/21 days) and weak-topic analytics                                    | Planned |
| v1.0    | Polish, Hindi UI, accessibility review                                                    | Planned |

## Contributing

Syllabus content, lecture timestamps and code are all welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers the data format and some legal rules about YouTube and question papers that every contribution must follow.

## License

[MIT](LICENSE) © 2026 Shaurya

_Built with AI assistance (Claude); design decisions and code reviewed by me._
