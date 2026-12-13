# Contributing to Abhyas

Thanks for helping. There are three kinds of contribution:

- **Syllabus content**: adding chapters and topics, or fixing ones that don't match the official syllabus. No coding needed, only JSON.
- **Lecture timestamps** (from v0.2): linking topics to the exact moment a free YouTube lecture explains them.
- **Code**: bug fixes and features from the [roadmap](README.md#roadmap).

For anything bigger than a small fix, open an issue first so we can agree on the approach before you spend time on it.

## Legal rules (read these first)

Abhyas must stay safe to host and share. Every contribution has to follow these rules; pull requests that break them will be closed.

### YouTube lectures

- Videos are shown **only through YouTube's official embedded player** (the standard `youtube.com/embed` iframe or the IFrame Player API).
- **Never download, re-host, scrape, or extract** video, audio, thumbnails, transcripts or captions.
- **Don't nest the player inside another site's frame**, and don't cover, hide or disable its standard features: captions, the YouTube logo and link, controls, ads.
- The repo stores **only our own data about a video**: the video ID, start and end timestamps, and which topics it covers. Titles and descriptions we write ourselves are fine; copying YouTube's are not.
- Only link to lectures that the channel itself has published publicly for free.

### Previous-year questions (PYQs)

- The repo ships **an index only**: which exam, year, shift and question number, plus the topic tags we assign. Never the question text, figures, options or official answer keys.
- **We never redistribute question papers.** Users download the official papers from NTA (or the JEE Advanced site) themselves and import them into the app, which processes them **on the user's own device**. Nothing from the paper is uploaded anywhere.
- Don't add links to unofficial copies of papers.

If you're unsure whether something is allowed, ask in an issue before writing it.

## Syllabus content

The syllabus lives in [`data/syllabus.json`](data/syllabus.json), described by [`schemas/syllabus.schema.json`](schemas/syllabus.schema.json). Editors such as VS Code read the `$schema` line at the top and will autocomplete fields and underline mistakes as you type.

### Shape

<!-- prettier-ignore -->
```jsonc
{
  "$schema": "../schemas/syllabus.schema.json",
  "schemaVersion": 1, // shape of the file; only changes with the code
  "syllabusVersion": "2026.1", // bump the number after the dot when you change content
  "sources": [
    // the official documents the content comes from
    {
      "exam": "main",
      "title": "JEE (Main) syllabus, National Testing Agency",
      "url": "https://jeemain.nta.nic.in/"
    }
  ],
  "subjects": [
    {
      "id": "phy", // one of: phy, chem, math
      "name": "Physics",
      "chapters": [
        {
          "id": "phy-kinematics",
          "name": "Kinematics",
          "topics": [
            {
              "id": "phy-kinematics-projectile",
              "name": "Projectile motion",
              "exams": ["main", "advanced"] // which syllabi list it
            }
          ]
        }
      ]
    }
  ]
}
```

### Rules for IDs

- **IDs are permanent.** People's saved progress and mistakes point at them. Never rename, delete or reuse an ID. To fix a typo, change `name`, not `id`.
- Lowercase words joined by hyphens: `phy-kinematics-projectile`. At most 64 characters.
- Every chapter and topic ID starts with its subject ID and a hyphen (`phy-`, `chem-`, `math-`).
- Every ID is unique across the whole file.
- If a topic really has to go, open an issue: removing it needs code to handle the existing saved data.

### Rules for content

- Follow the **official** syllabus documents for JEE Main (NTA) and JEE Advanced. Set `exams` to the exams whose syllabus actually lists the topic. Some topics are in only one of them.
- Use the official wording where you can, shortened if it's very long (names max 120 characters).
- Split a chapter into topics a student can mark done in one or two study sessions.
- The Physics chapters in the repo were written from memory of the official syllabus and **still need checking against the official PDFs**. Corrections are very welcome; please say which document and page you checked against.

### Check your change

```sh
npm run validate:content
```

It checks the file against the schema and the ID rules, and prints exactly what's wrong and where. The same check runs automatically on every pull request.

## Code

### Setup

```sh
npm install
npm run dev      # http://localhost:5173/abhyas/
npm test
```

Before opening a pull request, run:

```sh
npm run format && npm test && npm run build
```

`build` also runs the TypeScript check. CI runs all of these plus `validate:content`.

### Guidelines

- **Keep logic out of the UI.** Rules go in `src/domain/` as plain functions with no browser APIs. Pass in things like the current time (`now`) instead of calling `Date.now()` inside, so they're easy to test. Each rule gets a test.
- **Database changes**: never edit an existing `db.version(n)` in `src/db/db.ts`. Add a new version. People's phones already have the old one.
- **Backup format**: if you add data that users would want to keep, add it to the backup in `src/domain/backup.ts` and its validation, and bump `BACKUP_VERSION` if old files would no longer be read correctly.
- **No new dependencies** without discussing it in an issue first. The app should stay small (about 50 KB) and fast on cheap phones.
- **No tracking, analytics, accounts or network calls** with user data. The app is local-first on purpose.
- **Design**: the UI is black, white and grey. Colour is only used for topic status and for errors and delete. Test on a phone-sized screen (about 375 px wide) in both light and dark mode.
- **Plain language** in the UI. Many users are 16–18 and reading in their second language.
- Prettier settles formatting; don't change its settings in a feature PR.

### Commits and pull requests

- One feature or fix per pull request, in small commits with clear messages: what changed and why.
- Describe how you tested it, and add screenshots for UI changes.
- By contributing, you agree that your contribution is released under the [MIT license](LICENSE).
