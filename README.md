# Abhyas

A free, open-source, local-first study companion for JEE aspirants, built around a **closed learning loop**:

> Solve a PYQ → get it wrong → log it in the mistake notebook with an error type → jump to the exact free-lecture timestamp for that concept → spaced re-test (3 / 7 / 21 days) → see _where_ your marks are lost.

No accounts, no backend, no tracking. Your data stays on your phone.

**Live:** https://praxis-shaurya.github.io/abhyas/

> 🚧 Early development: v0.1 is being built. Full README (screenshots, install and deploy steps) coming with the v0.1 release.

## Roadmap

| Version | Scope                                                                    |
| ------- | ------------------------------------------------------------------------ |
| v0.1    | Syllabus tracker, Pomodoro timer, mistake notebook, backup export/import |
| v0.2    | Lecture index: syllabus topics → timestamped free YouTube lectures       |
| v0.3    | PYQ import, practice mode, answer checking                               |
| v0.4    | Spaced repetition, weak-topic analytics                                  |
| v1.0    | Polish, Hindi UI, accessibility                                          |

## Run locally

Requires Node.js 20.19+ or 22.12+ (Vite 8's minimum).

```sh
npm install
npm run dev
```

## Deploy

Every push to `main` builds the app and publishes it to GitHub Pages via [`deploy.yml`](.github/workflows/deploy.yml). Pull requests run formatting, typecheck and build checks via [`ci.yml`](.github/workflows/ci.yml).

One-time setup for a fork: **Settings → Pages → Build and deployment → Source: GitHub Actions**. If your repo isn't named `abhyas`, change `base` in [`vite.config.ts`](vite.config.ts) to `/<your-repo-name>/`.

## License

[MIT](LICENSE) © 2026 Shaurya

_Built with AI assistance (Claude); design decisions and code reviewed by me._
