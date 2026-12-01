import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Core } from '@strapi/strapi';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import tours, { CONTENT_MANAGER_CREATE, CONTENT_MANAGER_READ, TOURS_FOLDER } from './tours';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'open-editor-guide-app-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const writeTour = async (srcFolder: string, id: string, extra: Record<string, unknown> = {}) => {
  const folder = join(root, srcFolder, TOURS_FOLDER);
  await mkdir(folder, { recursive: true });
  await writeFile(
    join(folder, `${id}.json`),
    JSON.stringify({
      formatVersion: 1,
      id,
      kind: 'contentType',
      contentType: 'api::article.article',
      title: { en: id },
      steps: [
        {
          id: 's',
          target: { type: 'field', field: 'title' },
          title: { en: 'T' },
          body: { en: 'B' },
        },
      ],
      ...extra,
    })
  );
};

const fakeStrapi = ({ development }: { development: boolean }) =>
  ({
    config: {
      get: (key: string, fallback: unknown) => (key === 'autoReload' ? development : fallback),
    },
    dirs: { app: { src: join(root, 'src') }, dist: { src: join(root, 'dist', 'src') } },
    contentTypes: {
      'api::article.article': {
        kind: 'collectionType',
        info: { displayName: 'Article' },
        attributes: { title: { type: 'string' } },
      },
      'api::page.page': {
        kind: 'singleType',
        info: { displayName: 'Page' },
        attributes: { title: { type: 'string' } },
      },
    },
    components: {},
  }) as unknown as Core.Strapi;

const canRead = (...uids: string[]) => ({
  ability: {
    can: (action: string, subject?: string) =>
      action === CONTENT_MANAGER_READ && subject !== undefined && uids.includes(subject),
  },
  roles: ['strapi-editor'],
});

describe('tours service', () => {
  it('reads the source folder in development mode, on every call', async () => {
    const service = tours({ strapi: fakeStrapi({ development: true }) });
    await writeTour('dist/src', 'built');
    expect((await service.getAll()).tours).toEqual([]);

    await writeTour('src', 'edited');
    expect((await service.getAll()).tours.map((tour) => tour.id)).toEqual(['edited']);
  });

  it('prefers the build output in production and reads it once', async () => {
    await writeTour('src', 'source');
    await writeTour('dist/src', 'built');
    const service = tours({ strapi: fakeStrapi({ development: false }) });
    expect((await service.getAll()).tours.map((tour) => tour.id)).toEqual(['built']);

    await writeTour('dist/src', 'added-later');
    expect((await service.getAll()).tours.map((tour) => tour.id)).toEqual(['built']);
  });

  it('falls back to the source folder in production when the build has no tours', async () => {
    await writeTour('src', 'source');
    const service = tours({ strapi: fakeStrapi({ development: false }) });
    expect((await service.getAll()).tours.map((tour) => tour.id)).toEqual(['source']);
  });

  it('adds reference problems as warnings', async () => {
    await writeTour('src', 'broken-field', {
      steps: [
        {
          id: 's',
          target: { type: 'field', field: 'subtitle' },
          title: { en: 'T' },
          body: { en: 'B' },
        },
      ],
    });
    const service = tours({ strapi: fakeStrapi({ development: true }) });
    const { tours: loaded, problems } = await service.getAll();
    expect(loaded).toHaveLength(1);
    expect(problems).toEqual([
      {
        file: 'broken-field.json',
        severity: 'warning',
        message: 'Step "s": Field "subtitle" does not exist',
      },
    ]);
  });

  it('lists only enabled tours of readable content types, ordered by position', async () => {
    await writeTour('src', 'second', { position: 2 });
    await writeTour('src', 'first', { position: 1 });
    await writeTour('src', 'disabled', { enabled: false });
    await writeTour('src', 'pages', { contentType: 'api::page.page' });
    const service = tours({ strapi: fakeStrapi({ development: true }) });

    const listed = await service.listForUser(canRead('api::article.article'));

    expect(listed.map((tour) => tour.id)).toEqual(['first', 'second']);
    expect(await service.listForUser(canRead())).toEqual([]);
  });

  it('describes the content types and whether the user may create entries', async () => {
    await writeTour('src', 'articles');
    await writeTour('src', 'pages', { contentType: 'api::page.page' });
    const service = tours({ strapi: fakeStrapi({ development: true }) });
    const ability = {
      can: (action: string, subject?: string) =>
        action === CONTENT_MANAGER_READ ||
        (action === CONTENT_MANAGER_CREATE && subject === 'api::article.article'),
    };

    const listed = await service.listForUser({ ability, roles: [] });

    expect(listed.map(({ id, contentTypes }) => ({ id, contentTypes }))).toEqual([
      {
        id: 'articles',
        contentTypes: {
          'api::article.article': {
            kind: 'collectionType',
            displayName: 'Article',
            canCreate: true,
          },
        },
      },
      {
        id: 'pages',
        contentTypes: {
          'api::page.page': { kind: 'singleType', displayName: 'Page', canCreate: false },
        },
      },
    ]);
  });

  it('shows tours with roles only to users with one of them', async () => {
    await writeTour('src', 'for-editors', { roles: ['strapi-editor'] });
    await writeTour('src', 'for-authors', { roles: ['strapi-author'] });
    await writeTour('src', 'for-everyone');
    const service = tours({ strapi: fakeStrapi({ development: true }) });

    const listed = await service.listForUser(canRead('api::article.article'));

    expect(listed.map((tour) => tour.id).sort()).toEqual(['for-editors', 'for-everyone']);
  });

  it('shows a scenario only to users who may read all of its content types', async () => {
    await writeTour('src', 'setup', {
      kind: 'scenario',
      contentType: undefined,
      steps: [
        {
          id: 'page',
          location: { view: 'edit', contentType: 'api::page.page' },
          target: { type: 'none' },
          title: { en: 'Page' },
          body: { en: 'B' },
        },
        {
          id: 'articles',
          location: { view: 'list', contentType: 'api::article.article' },
          target: { type: 'none' },
          title: { en: 'Articles' },
          body: { en: 'B' },
        },
      ],
    });
    const service = tours({ strapi: fakeStrapi({ development: true }) });

    expect(await service.listForUser(canRead('api::article.article'))).toEqual([]);
    const [scenario] = await service.listForUser(canRead('api::article.article', 'api::page.page'));
    expect(Object.keys(scenario.contentTypes)).toEqual(['api::page.page', 'api::article.article']);
  });
});
