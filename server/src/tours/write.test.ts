import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { parseTour, type TourFile } from './format';
import { deleteTourFile, tourFileExists, writeTourFile } from './write';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'open-editor-guide-write-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const tour = (id: string): TourFile => {
  const result = parseTour({
    formatVersion: 1,
    id,
    kind: 'contentType',
    contentType: 'api::article.article',
    title: { en: 'Article' },
    steps: [],
  });
  if (!result.success) {
    throw new Error(result.errors.join('\n'));
  }
  return result.tour;
};

describe('tour files', () => {
  it('creates the folder and writes formatted JSON without leaving a temporary file', async () => {
    const directory = join(root, 'src', 'open-editor-guide', 'tours');
    await writeTourFile(directory, tour('article-basics'));

    expect(await readdir(directory)).toEqual(['article-basics.json']);
    const content = await readFile(join(directory, 'article-basics.json'), 'utf8');
    expect(content).toBe(`${JSON.stringify(tour('article-basics'), null, 2)}\n`);
    expect(content.split('\n')[1]).toBe('  "formatVersion": 1,');
  });

  it('reports whether a tour file exists and deletes it', async () => {
    await writeTourFile(root, tour('article-basics'));
    expect(await tourFileExists(root, 'article-basics')).toBe(true);
    expect(await tourFileExists(root, 'other')).toBe(false);

    await deleteTourFile(root, 'article-basics');
    expect(await tourFileExists(root, 'article-basics')).toBe(false);
  });

  it('refuses IDs that could leave the folder', async () => {
    await expect(tourFileExists(root, '../package')).rejects.toThrow('Invalid tour ID');
    await expect(deleteTourFile(root, '../../etc/passwd')).rejects.toThrow('Invalid tour ID');
    await expect(writeTourFile(root, { ...tour('a'), id: '../a' })).rejects.toThrow(
      'Invalid tour ID'
    );
  });
});
