import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createProject, writeJson } from './fixtures';
import { directorySource, isCheckable, readProjectSchema } from './schema-files';

const projects: string[] = [];
afterEach(() => {
  for (const project of projects.splice(0)) {
    rmSync(project, { recursive: true, force: true });
  }
});

const project = () => {
  const root = createProject();
  projects.push(root);
  return root;
};

describe('schema from the project files', () => {
  it('builds the UIDs of content types and components as Strapi does', async () => {
    const root = project();
    writeJson(root, 'src/api/blog-post/content-types/blogPost/schema.json', {
      kind: 'singleType',
      attributes: { body: { type: 'richtext' } },
    });
    writeJson(root, 'src/extensions/users-permissions/content-types/user/schema.json', {
      kind: 'collectionType',
      attributes: { username: { type: 'string' } },
    });

    const schema = await readProjectSchema(directorySource(root));

    expect(Object.keys(schema.contentTypes).sort()).toEqual([
      'api::article.article',
      'api::blog-post.blog-post',
      'plugin::users-permissions.user',
    ]);
    expect(schema.contentTypes['api::blog-post.blog-post']).toEqual({
      kind: 'singleType',
      attributes: { body: { type: 'richtext' } },
    });
    expect(Object.keys(schema.components)).toEqual(['shared.seo']);
    expect(schema.problems).toEqual([]);
  });

  it('knows which content types it cannot check', async () => {
    const root = project();
    const folder = join(root, 'src/api/legacy/content-types/legacy');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'schema.js'), 'module.exports = {};\n');

    const schema = await readProjectSchema(directorySource(root));

    expect(schema.unreadable).toEqual(['api::legacy.legacy']);
    expect(isCheckable(schema, 'api::article.article')).toBe(true);
    expect(isCheckable(schema, 'api::missing.missing')).toBe(true);
    expect(isCheckable(schema, 'api::legacy.legacy')).toBe(false);
    expect(isCheckable(schema, 'plugin::users-permissions.user')).toBe(false);
    expect(isCheckable(schema, 'admin::user')).toBe(false);
  });

  it('reports schema files it cannot read', async () => {
    const root = project();
    const file = join(root, 'src/components/shared/broken.json');
    writeFileSync(file, '{ "attributes": ');
    writeJson(root, 'src/components/shared/empty.json', { info: {} });

    const schema = await readProjectSchema(directorySource(root));

    expect(schema.problems).toEqual([
      {
        file: 'src/components/shared/broken.json',
        message: expect.stringMatching(/^Invalid JSON/),
      },
      { file: 'src/components/shared/empty.json', message: 'The schema has no attributes' },
    ]);
  });
});
