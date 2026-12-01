import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ID_PATTERN, type TourFile } from './format';
import { isMissing } from './read';

/** Every file name comes from a validated tour ID; checked again here before touching the disk. */
const fileOf = (directory: string, id: string) => {
  if (!ID_PATTERN.test(id)) {
    throw new Error(`Invalid tour ID "${id}"`);
  }
  return join(directory, `${id}.json`);
};

export const tourFileExists = async (directory: string, id: string) => {
  try {
    return (await stat(fileOf(directory, id))).isFile();
  } catch (error) {
    if (isMissing(error)) {
      return false;
    }
    throw error;
  }
};

/** Writes through a hidden temporary file, so neither readers nor the develop watcher see half a file. */
export const writeTourFile = async (directory: string, tour: Pick<TourFile, 'id'>) => {
  const target = fileOf(directory, tour.id);
  const temporary = join(directory, `.${tour.id}.json.tmp`);
  await mkdir(directory, { recursive: true });
  await writeFile(temporary, `${JSON.stringify(tour, null, 2)}\n`, 'utf8');
  await rename(temporary, target);
};

export const deleteTourFile = async (directory: string, id: string) => {
  await rm(fileOf(directory, id));
};
