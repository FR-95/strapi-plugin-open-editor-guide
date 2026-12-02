// Validates a Conventional Commits header (https://www.conventionalcommits.org).
// Usage: check-commit-message.mjs <message-file>   (commit-msg hook)
//        printf '%s' "$TITLE" | check-commit-message.mjs -   (CI, pull request titles)
import { readFileSync } from 'node:fs';

const TYPES = [
  'build',
  'chore',
  'ci',
  'docs',
  'feat',
  'fix',
  'perf',
  'refactor',
  'revert',
  'style',
  'test',
];
const MAX_HEADER_LENGTH = 100;
const HEADER = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9][a-z0-9-]*\\))?!?: \\S.*$`);
// Messages Git writes itself, and commits that are squashed away before merging.
const EXEMPT = /^(Merge |Revert "|fixup! |squash! |amend! )/;

const source = process.argv[2];
if (!source) {
  console.error('Usage: check-commit-message.mjs <message-file | ->');
  process.exit(2);
}

const raw = readFileSync(source === '-' ? 0 : source, 'utf8');
const header = raw.split('\n').find((line) => line.trim() !== '' && !line.startsWith('#')) ?? '';

if (EXEMPT.test(header)) {
  process.exit(0);
}

const problems = [];
if (!HEADER.test(header)) {
  problems.push('The header must look like "type(scope): summary" or "type: summary".');
  problems.push(`Allowed types: ${TYPES.join(', ')}. Add "!" before ":" for breaking changes.`);
}
if (header.length > MAX_HEADER_LENGTH) {
  problems.push(`The header has ${header.length} characters, the limit is ${MAX_HEADER_LENGTH}.`);
}

if (problems.length) {
  console.error(`Invalid commit message header:\n  ${header || '(empty)'}\n`);
  for (const problem of problems) {
    console.error(`- ${problem}`);
  }
  console.error('\nExamples: "feat(admin): add tour builder", "fix: skip hidden fields"');
  process.exit(1);
}
