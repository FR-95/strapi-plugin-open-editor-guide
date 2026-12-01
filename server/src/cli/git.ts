import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type { FileSource } from './schema-files';

const run = promisify(execFile);

/** A problem with the command line or the environment, not with the tours. */
export class UsageError extends Error {}

// Branch and tag names, commit hashes and expressions such as HEAD~1 or origin/main@{1}.
// Never an option: Git reads arguments that start with "-" as options.
const REVISION = /^[A-Za-z0-9_][A-Za-z0-9._/@{}~^-]*$/;

const git = async (cwd: string, args: string[]) => {
  const { stdout } = await run('git', args, { cwd, maxBuffer: 64 * 1024 * 1024 });
  return stdout;
};

/** The schema files at the merge base of a revision and HEAD, which is what a pull request changes. */
export const gitSource = async (
  cwd: string,
  revision: string
): Promise<{ source: FileSource; commit: string }> => {
  if (!REVISION.test(revision)) {
    throw new UsageError(`Invalid Git revision "${revision}"`);
  }
  try {
    await git(cwd, ['rev-parse', '--is-inside-work-tree']);
  } catch (error) {
    throw new UsageError(
      (error as NodeJS.ErrnoException).code === 'ENOENT'
        ? '--base needs Git, which is not installed'
        : '--base needs a Git repository'
    );
  }
  try {
    await git(cwd, ['rev-parse', '--verify', '--quiet', `${revision}^{commit}`]);
  } catch {
    throw new UsageError(
      `Unknown Git revision "${revision}". In CI, fetch the base branch with its history.`
    );
  }
  let commit: string;
  try {
    commit = (await git(cwd, ['merge-base', revision, 'HEAD'])).trim();
  } catch {
    commit = (await git(cwd, ['rev-parse', `${revision}^{commit}`])).trim();
  }

  return {
    commit,
    source: {
      async list(folders) {
        const output = await git(cwd, [
          'ls-tree',
          '-r',
          '--name-only',
          '-z',
          commit,
          '--',
          ...folders,
        ]);
        return output.split('\0').filter(Boolean);
      },
      read: (path) => git(cwd, ['show', `${commit}:./${path}`]),
    },
  };
};
