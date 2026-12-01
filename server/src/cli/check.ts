import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { TOURS_FOLDER } from '../constants';
import { contentTypesOf, type TourFile } from '../tours/format';
import { readTourFiles } from '../tours/read';
import { describeIssue, findReferenceIssues } from '../tours/references';
import { writeTourFile } from '../tours/write';
import { gitSource, UsageError } from './git';
import { findRenames, type Renames, suggestPath } from './renames';
import {
  directorySource,
  isCheckable,
  lookupOf,
  type ProjectSchema,
  readProjectSchema,
} from './schema-files';

export interface Rename {
  where: string;
  contentType: string;
  from: string;
  to: string;
}

export interface CheckProblem {
  file: string;
  message: string;
  /** A rename found with a base revision; --fix applies it. */
  rename?: Rename;
}

export interface CheckResult {
  /** The tour folder, relative to the project. */
  folder: string;
  files: number;
  problems: CheckProblem[];
  /** Content types that tours use but the project files do not define. */
  unchecked: string[];
  /** The commit that renames were looked up against. */
  base?: string;
  fixed: Array<Rename & { file: string }>;
}

export interface CheckOptions {
  dir: string;
  base?: string;
  fix?: boolean;
}

const FOLDER = `src/${TOURS_FOLDER}`;

const assertProject = async (dir: string) => {
  const exists = async (path: string) => {
    try {
      await stat(join(dir, path));
      return true;
    } catch {
      return false;
    }
  };
  if (!(await exists('package.json')) || !(await exists('src'))) {
    throw new UsageError(`${dir} is not a Strapi project: package.json or src is missing`);
  }
};

const checkTours = async (dir: string, schema: ProjectSchema, renames?: Renames) => {
  const { tours, problems: fileProblems } = await readTourFiles(join(dir, FOLDER));
  const lookup = lookupOf(schema);
  const skip = (uid: string) => !isCheckable(schema, uid);
  const problems: CheckProblem[] = [
    ...schema.problems,
    ...fileProblems.map(({ file, message }) => ({ file, message })),
  ];
  const unchecked = new Set<string>();

  for (const tour of tours) {
    const file = `${tour.id}.json`;
    for (const uid of contentTypesOf(tour).filter(skip)) {
      unchecked.add(uid);
    }
    for (const issue of findReferenceIssues(tour, lookup, { skip })) {
      const suggestion =
        issue.field && renames
          ? suggestPath(issue.field.contentType, issue.field.path, lookup, renames)
          : undefined;
      if (issue.field && suggestion?.kind === 'renamed') {
        const { where, contentType, path } = issue.field;
        problems.push({
          file,
          message: `${where}: Field "${path}" was renamed to "${suggestion.path}"`,
          rename: { where, contentType, from: path, to: suggestion.path },
        });
      } else if (suggestion?.kind === 'ambiguous') {
        const options = suggestion.paths.map((path) => `"${path}"`).join(' or ');
        problems.push({ file, message: `${describeIssue(issue)}; renamed to ${options}?` });
      } else {
        problems.push({ file, message: describeIssue(issue) });
      }
    }
  }

  const files = new Set([
    ...tours.map((tour) => `${tour.id}.json`),
    ...fileProblems.map((p) => p.file),
  ]);
  return { tours, problems, unchecked: [...unchecked].sort(), files: files.size };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Rewrites only field paths, in the file as written, so other content keeps its form. */
const applyRenames = async (directory: string, tour: TourFile, renames: Rename[]) => {
  const renamed = (contentType: string, path: string) =>
    renames.find((rename) => rename.contentType === contentType && rename.from === path)?.to;
  const raw: unknown = JSON.parse(await readFile(join(directory, `${tour.id}.json`), 'utf8'));
  const list = tour.kind === 'hints' ? 'hints' : 'steps';
  if (!isRecord(raw) || !Array.isArray(raw[list])) {
    return;
  }
  const items: unknown[] = raw[list];
  const fields =
    tour.kind === 'hints'
      ? tour.hints.map((hint) => ({ target: hint.target, contentType: tour.contentType }))
      : tour.kind === 'scenario'
        ? tour.steps.map((step) => ({
            target: step.target,
            contentType: step.location.contentType,
          }))
        : tour.steps.map((step) => ({ target: step.target, contentType: tour.contentType }));
  fields.forEach(({ target, contentType }, index) => {
    const item = items[index];
    const written = isRecord(item) ? item.target : undefined;
    if (target.type === 'field' && isRecord(written)) {
      written.field = renamed(contentType, target.field) ?? written.field;
    }
  });
  if (tour.kind === 'contentType' && Array.isArray(raw.ignoredFields)) {
    raw.ignoredFields = raw.ignoredFields.map((field) =>
      typeof field === 'string' ? (renamed(tour.contentType, field) ?? field) : field
    );
  }
  await writeTourFile(directory, { ...raw, id: tour.id });
};

/** Checks the tour files of a project against its schema files, without starting Strapi (ADR 0009). */
export const runCheck = async ({ dir, base, fix = false }: CheckOptions): Promise<CheckResult> => {
  if (fix && !base) {
    throw new UsageError('--fix needs --base: renames are found by comparing with a Git revision');
  }
  await assertProject(dir);
  const schema = await readProjectSchema(directorySource(dir));
  let renames: Renames | undefined;
  let commit: string | undefined;
  if (base) {
    const previous = await gitSource(dir, base);
    commit = previous.commit;
    renames = findRenames(await readProjectSchema(previous.source), schema);
  }

  let result = await checkTours(dir, schema, renames);
  const fixed: CheckResult['fixed'] = [];
  if (fix) {
    for (const tour of result.tours) {
      const file = `${tour.id}.json`;
      const renamesOfTour = result.problems.flatMap((problem) =>
        problem.file === file && problem.rename ? [problem.rename] : []
      );
      if (renamesOfTour.length > 0) {
        await applyRenames(join(dir, FOLDER), tour, renamesOfTour);
        fixed.push(...renamesOfTour.map((rename) => ({ file, ...rename })));
      }
    }
    if (fixed.length > 0) {
      result = await checkTours(dir, schema, renames);
    }
  }

  return {
    folder: FOLDER,
    files: result.files,
    problems: result.problems,
    unchecked: result.unchecked,
    base: commit,
    fixed,
  };
};
