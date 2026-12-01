import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { type CheckResult, runCheck } from './check';
import { UsageError } from './git';

const USAGE = `Usage: open-editor-guide check [options]

Checks the tour files of a Strapi project against its content types and components,
without starting Strapi. Exits with 1 if a tour has a problem, with 2 if the check cannot run.

Options:
  --base <revision>  Compare with a Git revision to find renamed fields, e.g. origin/main or HEAD
  --fix              Apply unambiguous renames to the tour files (needs --base)
  --json             Print the result as JSON
  --dir <path>       The Strapi project (default: the current folder)
  -h, --help         Show this help
`;

export interface Output {
  out: (text: string) => void;
  err: (text: string) => void;
}

const standardOutput: Output = {
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

const report = (result: CheckResult) => {
  const lines = [`Checked ${plural(result.files, 'tour file')} in ${result.folder}.`];
  if (result.base) {
    lines.push(`Renamed fields compared with ${result.base.slice(0, 12)}.`);
  }
  for (const fixed of result.fixed) {
    lines.push(`Fixed ${fixed.file}: ${fixed.where}: "${fixed.from}" is now "${fixed.to}"`);
  }
  const files = [...new Set(result.problems.map((problem) => problem.file))];
  for (const file of files) {
    lines.push('', file);
    for (const problem of result.problems.filter((candidate) => candidate.file === file)) {
      lines.push(`  ${problem.message}${problem.rename ? ' (--fix applies it)' : ''}`);
    }
  }
  if (result.unchecked.length > 0) {
    lines.push(
      '',
      `Not checked, defined outside the project files: ${result.unchecked.join(', ')}`
    );
  }
  lines.push(
    '',
    result.problems.length === 0
      ? 'No problems.'
      : `${plural(result.problems.length, 'problem')} in ${plural(files.length, 'file')}.`
  );
  return `${lines.join('\n')}\n`;
};

/** Runs the command line; returns the exit code. */
export const main = async (args: string[], output: Output = standardOutput): Promise<number> => {
  let values: { base?: string; fix?: boolean; json?: boolean; dir?: string; help?: boolean };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        base: { type: 'string' },
        fix: { type: 'boolean' },
        json: { type: 'boolean' },
        dir: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    }));
  } catch (error) {
    output.err(`${(error as Error).message}\n\n${USAGE}`);
    return 2;
  }
  if (values.help) {
    output.out(USAGE);
    return 0;
  }
  if (positionals.length !== 1 || positionals[0] !== 'check') {
    output.err(USAGE);
    return 2;
  }

  try {
    const result = await runCheck({
      dir: resolve(values.dir ?? '.'),
      base: values.base,
      fix: values.fix,
    });
    output.out(values.json ? `${JSON.stringify(result, null, 2)}\n` : report(result));
    return result.problems.length === 0 ? 0 : 1;
  } catch (error) {
    output.err(
      error instanceof UsageError ? `${error.message}\n` : `${(error as Error).stack ?? error}\n`
    );
    return 2;
  }
};
