// Validates the community-editable content files in data/ against their JSON
// schemas, plus rules a JSON schema can't express (e.g. IDs unique across the
// whole tree). Runs in CI on every pull request: `npm run validate:content`.
//
// Plain .mjs instead of TypeScript so it runs with bare `node`, no build step.

import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function readJson(relPath) {
  const text = await readFile(path.join(root, relPath), 'utf8');
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`${relPath} is not valid JSON: ${err.message}`);
  }
}

/** Rules beyond the schema. Returns a list of human-readable problems. */
export function checkSyllabusRules(syllabus) {
  const problems = [];
  const seen = new Map(); // id -> where it was first seen

  const claim = (id, where) => {
    if (seen.has(id)) {
      problems.push(`duplicate id "${id}" at ${where} (first used at ${seen.get(id)})`);
    } else {
      seen.set(id, where);
    }
  };

  for (const [s, subject] of syllabus.subjects.entries()) {
    claim(subject.id, `subjects[${s}]`);
    for (const [c, chapter] of subject.chapters.entries()) {
      const chapterAt = `subjects[${s}].chapters[${c}]`;
      claim(chapter.id, chapterAt);
      if (!chapter.id.startsWith(`${subject.id}-`)) {
        problems.push(`${chapterAt}: id "${chapter.id}" must start with "${subject.id}-"`);
      }
      for (const [t, topic] of chapter.topics.entries()) {
        const topicAt = `${chapterAt}.topics[${t}]`;
        claim(topic.id, topicAt);
        if (!topic.id.startsWith(`${subject.id}-`)) {
          problems.push(`${topicAt}: id "${topic.id}" must start with "${subject.id}-"`);
        }
      }
    }
  }
  return problems;
}

const CONTENT = [
  {
    data: 'data/syllabus.json',
    schema: 'schemas/syllabus.schema.json',
    rules: checkSyllabusRules,
  },
];

async function main() {
  const ajv = new Ajv2020({ allErrors: true });
  let failed = false;

  for (const file of CONTENT) {
    const [data, schema] = await Promise.all([readJson(file.data), readJson(file.schema)]);
    const validate = ajv.compile(schema);

    const problems = validate(data)
      ? file.rules(data)
      : validate.errors.map((e) => `${e.instancePath || '(root)'} ${e.message}`);

    if (problems.length === 0) {
      console.log(`✓ ${file.data}`);
    } else {
      failed = true;
      console.error(`✗ ${file.data}`);
      for (const p of problems) console.error(`  - ${p}`);
    }
  }

  if (failed) process.exit(1);
}

// Only run when executed directly (`node scripts/validate-content.mjs`),
// not when imported, so the rule functions can be reused and tested.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
