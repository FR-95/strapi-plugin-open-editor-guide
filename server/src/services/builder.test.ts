import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import builder from './builder';
import tours, { TOURS_FOLDER } from './tours';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'open-editor-guide-builder-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const sourceFolder = () => join(root, 'src', TOURS_FOLDER);

const createBuilder = ({ development }: { development: boolean }) => {
  const services: Record<string, unknown> = {};
  const strapi = {
    config: {
      get: (key: string, fallback: unknown) => (key === 'autoReload' ? development : fallback),
    },
    dirs: { app: { root, src: join(root, 'src') }, dist: { src: join(root, 'dist', 'src') } },
    contentTypes: {
      'api::article.article': {
        uid: 'api::article.article',
        kind: 'collectionType',
        info: { displayName: 'Article' },
        attributes: {
          title: { type: 'string' },
          seo: { type: 'component', component: 'shared.seo' },
          createdAt: { type: 'datetime' },
        },
      },
      'plugin::open-editor-guide.progress': {
        uid: 'plugin::open-editor-guide.progress',
        pluginOptions: { 'content-manager': { visible: false } },
        attributes: {},
      },
      'admin::user': { uid: 'admin::user', attributes: {} },
    },
    components: {
      'shared.seo': {
        uid: 'shared.seo',
        info: { displayName: 'Seo' },
        attributes: { metaTitle: { type: 'string' } },
      },
    },
    plugin: () => ({ service: (name: string) => services[name] }),
    db: {
      query: () => ({
        findMany: async () => [{ code: 'strapi-editor', name: 'Editor', id: 2 }],
      }),
    },
  } as unknown as Core.Strapi;
  services.tours = tours({ strapi });
  services.builder = builder({ strapi });
  return services.builder as ReturnType<typeof builder>;
};

const tourBody = (overrides: Record<string, unknown> = {}) => ({
  formatVersion: 1,
  id: 'article-basics',
  kind: 'contentType',
  contentType: 'api::article.article',
  title: { en: 'Article' },
  steps: [
    {
      id: 'title',
      target: { type: 'field', field: 'title' },
      title: { en: 'Title' },
      body: { en: 'Body' },
    },
  ],
  ...overrides,
});

describe('builder service in development mode', () => {
  it('points new tour files to the installed JSON schema', async () => {
    const schemaFolder = join(root, 'node_modules', 'strapi-plugin-open-editor-guide');
    await mkdir(schemaFolder, { recursive: true });
    await writeFile(join(schemaFolder, 'tour.schema.json'), '{}');
    const service = createBuilder({ development: true });

    await service.create(tourBody());
    await service.create(tourBody({ id: 'own-schema', $schema: './custom.json' }));

    const read = async (id: string) =>
      JSON.parse(await readFile(join(sourceFolder(), `${id}.json`), 'utf8'));
    const created = await read('article-basics');
    expect(created.$schema).toBe(
      '../../../node_modules/strapi-plugin-open-editor-guide/tour.schema.json'
    );
    expect(Object.keys(created)[0]).toBe('$schema');
    expect((await read('own-schema')).$schema).toBe('./custom.json');
  });

  it('creates a tour file with the defaults and reports unknown fields', async () => {
    const service = createBuilder({ development: true });
    const result = await service.create(
      tourBody({ ignoredFields: ['subtitle'], steps: tourBody().steps })
    );

    expect(result.warnings).toEqual(['ignoredFields: Field "subtitle" does not exist']);
    const saved = JSON.parse(await readFile(join(sourceFolder(), 'article-basics.json'), 'utf8'));
    expect(saved).toMatchObject({ id: 'article-basics', version: 1, enabled: true });

    const overview = await service.overview();
    expect(overview).toMatchObject({ editable: true, folder: 'src/open-editor-guide/tours' });
    expect(overview.tours.map((tour) => tour.id)).toEqual(['article-basics']);
  });

  it('rejects invalid tours and existing IDs', async () => {
    const service = createBuilder({ development: true });
    await expect(service.create(tourBody({ formatVersion: 2 }))).rejects.toBeInstanceOf(
      errors.ValidationError
    );
    await service.create(tourBody());
    await expect(service.create(tourBody())).rejects.toBeInstanceOf(errors.ApplicationError);
  });

  it('updates a tour, but never its ID, and deletes it', async () => {
    const service = createBuilder({ development: true });
    await service.create(tourBody());

    await service.update('article-basics', tourBody({ title: { en: 'Changed' } }));
    const saved = JSON.parse(await readFile(join(sourceFolder(), 'article-basics.json'), 'utf8'));
    expect(saved.title).toEqual({ en: 'Changed' });

    await expect(
      service.update('article-basics', tourBody({ id: 'renamed' }))
    ).rejects.toBeInstanceOf(errors.ValidationError);
    await expect(service.update('missing', tourBody({ id: 'missing' }))).rejects.toBeInstanceOf(
      errors.NotFoundError
    );

    await service.remove('article-basics');
    expect(await readdir(sourceFolder())).toEqual([]);
    await expect(service.remove('article-basics')).rejects.toBeInstanceOf(errors.NotFoundError);
  });

  it('lists content types of the Content Manager without system fields, and the roles', async () => {
    const schema = await createBuilder({ development: true }).schema();
    expect(schema.roles).toEqual([{ code: 'strapi-editor', name: 'Editor' }]);
    expect(schema.contentTypes).toEqual([
      {
        uid: 'api::article.article',
        kind: 'collectionType',
        displayName: 'Article',
        attributes: [
          { name: 'title', type: 'string' },
          { name: 'seo', type: 'component', component: 'shared.seo' },
        ],
      },
    ]);
    expect(schema.components['shared.seo'].attributes).toEqual([
      { name: 'metaTitle', type: 'string' },
    ]);
  });
});

describe('builder service in production', () => {
  it('shows tours read-only and refuses every change', async () => {
    const service = createBuilder({ development: false });
    expect((await service.overview()).editable).toBe(false);
    await expect(service.create(tourBody())).rejects.toBeInstanceOf(errors.ForbiddenError);
    await expect(service.update('article-basics', tourBody())).rejects.toBeInstanceOf(
      errors.ForbiddenError
    );
    await expect(service.remove('article-basics')).rejects.toBeInstanceOf(errors.ForbiddenError);
  });
});
