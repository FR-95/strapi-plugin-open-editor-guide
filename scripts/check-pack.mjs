// Checks what `npm publish` would ship and what it would pull into a Strapi project:
// - only built files and package metadata, never sources, tests, source maps or secrets
// - only approved runtime dependencies, each exactly pinned, without own dependencies or install scripts
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED_FILES = [
  /^dist\//,
  /^bin\/open-editor-guide\.js$/,
  /^package\.json$/,
  /^tour\.schema\.json$/,
  /^README\.md$/,
  /^CHANGELOG\.md$/,
  /^LICENSE$/,
];
const REQUIRED_FILES = [
  'dist/admin/index.js',
  'dist/admin/index.mjs',
  'dist/server/index.js',
  'dist/server/index.mjs',
  'dist/cli/index.js',
  'bin/open-editor-guide.js',
  'tour.schema.json',
  'LICENSE',
  'README.md',
];
const FORBIDDEN_FILES = [/\.test\.[cm]?[jt]sx?$/, /(^|\/)\.env/, /\.map$/];
const MAX_UNPACKED_BYTES = 2 * 1024 * 1024;
// Adding a runtime dependency is a security decision: discuss it in an issue before extending this list.
const APPROVED_DEPENDENCIES = ['driver.js'];

const root = join(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const lockfile = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));

const [result] = JSON.parse(
  execFileSync('npm', ['pack', '--dry-run', '--json'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
);
const files = result.files.map((file) => file.path);

const problems = [
  ...files
    .filter((file) => !ALLOWED_FILES.some((pattern) => pattern.test(file)))
    .map((file) => `unexpected file: ${file}`),
  ...files
    .filter((file) => FORBIDDEN_FILES.some((pattern) => pattern.test(file)))
    .map((file) => `forbidden file: ${file}`),
  ...REQUIRED_FILES.filter((file) => !files.includes(file)).map(
    (file) => `missing file: ${file} (run the build first)`
  ),
];
if (result.unpackedSize > MAX_UNPACKED_BYTES) {
  problems.push(`unpacked size ${result.unpackedSize} bytes exceeds ${MAX_UNPACKED_BYTES} bytes`);
}

for (const [name, range] of Object.entries(manifest.dependencies ?? {})) {
  if (!APPROVED_DEPENDENCIES.includes(name)) {
    problems.push(`runtime dependency "${name}" is not approved`);
  }
  if (!/^\d+\.\d+\.\d+$/.test(range)) {
    problems.push(
      `runtime dependency "${name}" must be pinned to an exact version, found "${range}"`
    );
  }
  const locked = lockfile.packages[`node_modules/${name}`];
  if (!locked) {
    problems.push(`runtime dependency "${name}" is missing in package-lock.json`);
    continue;
  }
  if (Object.keys(locked.dependencies ?? {}).length) {
    problems.push(`runtime dependency "${name}" brings transitive dependencies`);
  }
  if (locked.hasInstallScript) {
    problems.push(`runtime dependency "${name}" has an install script`);
  }
}

if (problems.length) {
  console.error(`${result.name}@${result.version} package check failed:`);
  for (const problem of problems) {
    console.error(`- ${problem}`);
  }
  process.exit(1);
}

console.log(
  `${result.name}@${result.version}: ${files.length} files, ${result.unpackedSize} bytes unpacked, ` +
    `runtime dependencies: ${Object.keys(manifest.dependencies ?? {}).join(', ') || 'none'}. OK`
);
