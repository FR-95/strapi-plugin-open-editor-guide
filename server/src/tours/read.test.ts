import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { LIMITS } from './format';
import { readTourFiles } from './read';

const tour = (id: string) => ({
  formatVersion: 1,
  id,
  kind: 'contentType',
  contentType: 'api::article.article',
  title: { en: id },
  steps: [],
});

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'open-editor-guide-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

const write = (file: string, content: unknown) =>
  writeFile(join(directory, file), typeof content === 'string' ? content : JSON.stringify(content));

describe('readTourFiles', () => {
  it('returns no tours for a missing folder', async () => {
    expect(await readTourFiles(join(directory, 'missing'))).toEqual({ tours: [], problems: [] });
  });

  it('reads valid tours in file name order and ignores other files', async () => {
    await write('b-tour.json', tour('b-tour'));
    await write('a-tour.json', tour('a-tour'));
    await write('notes.md', '# not a tour');
    await write('.hidden.json', tour('hidden'));

    const { tours, problems } = await readTourFiles(directory);

    expect(tours.map((loaded) => loaded.id)).toEqual(['a-tour', 'b-tour']);
    expect(problems).toEqual([]);
  });

  it('reports invalid files as errors and keeps the valid ones', async () => {
    await write('valid.json', tour('valid'));
    await write('broken.json', '{ "id": ');
    await write('invalid.json', { ...tour('invalid'), formatVersion: 99 });
    await write('renamed.json', tour('original'));

    const { tours, problems } = await readTourFiles(directory);

    expect(tours.map((loaded) => loaded.id)).toEqual(['valid']);
    expect(problems).toEqual([
      { file: 'broken.json', severity: 'error', message: expect.stringMatching(/^Invalid JSON/) },
      { file: 'invalid.json', severity: 'error', message: expect.stringMatching(/^formatVersion/) },
      {
        file: 'renamed.json',
        severity: 'error',
        message: 'The file name must be "original.json", the tour ID',
      },
    ]);
  });

  it('does not parse files above the size limit', async () => {
    await write('large.json', ' '.repeat(LIMITS.fileBytes + 1));
    const { problems } = await readTourFiles(directory);
    expect(problems).toEqual([
      { file: 'large.json', severity: 'error', message: 'The file is larger than 256 KB' },
    ]);
  });

  it('reports a folder named like a tour file', async () => {
    await mkdir(join(directory, 'folder.json'));
    const { problems } = await readTourFiles(directory);
    expect(problems).toEqual([{ file: 'folder.json', severity: 'error', message: 'Not a file' }]);
  });
});
