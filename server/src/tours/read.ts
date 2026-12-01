import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { LIMITS, parseTour, type TourFile } from './format';

export interface TourProblem {
  file: string;
  /** Errors skip the tour; warnings keep it. */
  severity: 'error' | 'warning';
  message: string;
}

export interface TourCollection {
  tours: TourFile[];
  problems: TourProblem[];
}

export const isMissing = (error: unknown) => {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === 'ENOENT' || code === 'ENOTDIR';
};

const readTourFile = async (
  directory: string,
  file: string
): Promise<{ tour: TourFile } | { errors: string[] }> => {
  const path = join(directory, file);
  const info = await stat(path);
  if (!info.isFile()) {
    return { errors: ['Not a file'] };
  }
  if (info.size > LIMITS.fileBytes) {
    return { errors: [`The file is larger than ${LIMITS.fileBytes / 1024} KB`] };
  }

  let value: unknown;
  try {
    value = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    return { errors: [`Invalid JSON: ${(error as Error).message}`] };
  }

  const result = parseTour(value);
  if (!result.success) {
    return { errors: result.errors };
  }
  if (file !== `${result.tour.id}.json`) {
    return { errors: [`The file name must be "${result.tour.id}.json", the tour ID`] };
  }
  return { tour: result.tour };
};

/** Reads and validates every `*.json` file of a folder. A missing folder means no tours. */
export const readTourFiles = async (directory: string): Promise<TourCollection> => {
  let entries: string[];
  try {
    entries = await readdir(directory);
  } catch (error) {
    if (isMissing(error)) {
      return { tours: [], problems: [] };
    }
    throw error;
  }

  const files = entries.filter((name) => name.endsWith('.json') && !name.startsWith('.')).sort();
  const tours: TourFile[] = [];
  const problems: TourProblem[] = [];

  if (files.length > LIMITS.files) {
    problems.push({
      file: files[LIMITS.files],
      severity: 'error',
      message: `More than ${LIMITS.files} tour files; this and all later files are ignored`,
    });
  }

  for (const file of files.slice(0, LIMITS.files)) {
    const result = await readTourFile(directory, file);
    if ('tour' in result) {
      tours.push(result.tour);
    } else {
      for (const message of result.errors) {
        problems.push({ file, severity: 'error', message });
      }
    }
  }

  return { tours, problems };
};
