import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { runCheck } from './check';
import { ARTICLE, ARTICLE_TOUR, createProject, createRepository, SEO, writeJson } from './fixtures';
import { UsageError } from './git';
import { main } from './index';

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

const project = () => {
  const root = createProject();
  folders.push(root);
  return root;
};

const repository = () => {
  const created = createRepository();
  folders.push(created.repository);
  return created.project;
};

/** Article loses title and Seo loses metaTitle; both come back under a new name. */
const renameFields = (root: string) => {
  const { title, ...rest } = ARTICLE.attributes;
  writeJson(root, 'src/api/article/content-types/article/schema.json', {
    ...ARTICLE,
    attributes: { headline: title, ...rest },
  });
  writeJson(root, 'src/components/shared/seo.json', {
    ...SEO,
    attributes: { title: SEO.attributes.metaTitle },
  });
};

const tourFile = (root: string) =>
  JSON.parse(readFileSync(join(root, 'src/open-editor-guide/tours/article-basics.json'), 'utf8'));

describe('check', () => {
  it('passes a project whose tours match its schema', async () => {
    expect(await runCheck({ dir: project() })).toEqual({
      folder: 'src/open-editor-guide/tours',
      files: 1,
      problems: [],
      unchecked: [],
      base: undefined,
      fixed: [],
    });
  });

  it('reports invalid files, missing fields and what it cannot check', async () => {
    const root = project();
    writeJson(root, 'src/open-editor-guide/tours/broken.json', { formatVersion: 1 });
    writeJson(root, 'src/open-editor-guide/tours/users.json', {
      formatVersion: 1,
      id: 'users',
      kind: 'scenario',
      title: { en: 'Users' },
      steps: [
        {
          id: 'locale',
          location: { view: 'list', contentType: 'plugin::i18n.locale' },
          target: { type: 'field', field: 'code' },
          title: { en: 'L' },
          body: { en: 'B' },
        },
        {
          id: 'article',
          location: { view: 'edit', contentType: 'api::article.article' },
          target: { type: 'field', field: 'subtitle' },
          title: { en: 'A' },
          body: { en: 'B' },
        },
      ],
    });

    const result = await runCheck({ dir: root });

    expect(result.files).toBe(3);
    expect(result.problems).toEqual([
      expect.objectContaining({ file: 'broken.json' }),
      { file: 'users.json', message: 'Step "article": Field "subtitle" does not exist' },
    ]);
    expect(result.unchecked).toEqual(['plugin::i18n.locale']);
  });

  it('names renamed fields when it compares with a Git revision', async () => {
    const root = repository();
    renameFields(root);

    expect((await runCheck({ dir: root })).problems).toEqual([
      { file: 'article-basics.json', message: 'Step "title": Field "title" does not exist' },
      { file: 'article-basics.json', message: 'Step "seo": Field "seo.metaTitle" does not exist' },
    ]);

    const result = await runCheck({ dir: root, base: 'HEAD' });
    expect(result.base).toMatch(/^[0-9a-f]{40}$/);
    expect(result.problems).toEqual([
      {
        file: 'article-basics.json',
        message: 'Step "title": Field "title" was renamed to "headline"',
        rename: {
          where: 'Step "title"',
          contentType: 'api::article.article',
          from: 'title',
          to: 'headline',
        },
      },
      {
        file: 'article-basics.json',
        message: 'Step "seo": Field "seo.metaTitle" was renamed to "seo.title"',
        rename: {
          where: 'Step "seo"',
          contentType: 'api::article.article',
          from: 'seo.metaTitle',
          to: 'seo.title',
        },
      },
    ]);
  });

  it('applies unambiguous renames with --fix and leaves the rest of the file alone', async () => {
    const root = repository();
    renameFields(root);

    const result = await runCheck({ dir: root, base: 'HEAD', fix: true });

    expect(result.problems).toEqual([]);
    expect(result.fixed.map(({ file, from, to }) => ({ file, from, to }))).toEqual([
      { file: 'article-basics.json', from: 'title', to: 'headline' },
      { file: 'article-basics.json', from: 'seo.metaTitle', to: 'seo.title' },
    ]);
    const written = tourFile(root);
    expect(written.steps.map((step: { target: { field: string } }) => step.target.field)).toEqual([
      'headline',
      'seo.title',
    ]);
    expect(written).toEqual({
      ...ARTICLE_TOUR,
      steps: ARTICLE_TOUR.steps.map((step, index) => ({
        ...step,
        target: { type: 'field', field: ['headline', 'seo.title'][index] },
      })),
    });
  });

  it('renames the fields of hints as well', async () => {
    const root = repository();
    writeJson(root, 'src/open-editor-guide/tours/article-hints.json', {
      formatVersion: 1,
      id: 'article-hints',
      kind: 'hints',
      contentType: 'api::article.article',
      hints: [{ id: 'meta', target: { type: 'field', field: 'seo.metaTitle' }, body: { en: 'M' } }],
    });
    renameFields(root);

    const result = await runCheck({ dir: root, base: 'HEAD', fix: true });

    expect(result.problems).toEqual([]);
    expect(result.fixed).toContainEqual(
      expect.objectContaining({ file: 'article-hints.json', where: 'Hint "meta"', to: 'seo.title' })
    );
    const written = JSON.parse(
      readFileSync(join(root, 'src/open-editor-guide/tours/article-hints.json'), 'utf8')
    );
    expect(written.hints[0].target).toEqual({ type: 'field', field: 'seo.title' });
  });

  it('refuses what it cannot do', async () => {
    const root = repository();
    await expect(runCheck({ dir: root, fix: true })).rejects.toThrow(UsageError);
    await expect(runCheck({ dir: root, base: '--output=x' })).rejects.toThrow(
      'Invalid Git revision'
    );
    await expect(runCheck({ dir: root, base: 'no-such-branch' })).rejects.toThrow(
      'Unknown Git revision'
    );
    await expect(runCheck({ dir: project(), base: 'HEAD' })).rejects.toThrow(
      '--base needs a Git repository'
    );
    await expect(runCheck({ dir: join(root, 'src') })).rejects.toThrow('is not a Strapi project');
  });
});

describe('command line', () => {
  const capture = () => {
    const output = { out: '', err: '' };
    return {
      output,
      io: {
        out: (text: string) => (output.out += text),
        err: (text: string) => (output.err += text),
      },
    };
  };

  it('prints a summary and exits with 0 or 1', async () => {
    const root = project();
    const ok = capture();
    expect(await main(['check', '--dir', root], ok.io)).toBe(0);
    expect(ok.output.out).toContain('Checked 1 tour file in src/open-editor-guide/tours.');
    expect(ok.output.out).toContain('No problems.');

    renameFields(root);
    const failing = capture();
    expect(await main(['check', '--dir', root], failing.io)).toBe(1);
    expect(failing.output.out).toContain('article-basics.json\n  Step "title": Field "title"');
    expect(failing.output.out).toContain('2 problems in 1 file.');
  });

  it('prints JSON for other tools', async () => {
    const { output, io } = capture();
    expect(await main(['check', '--json', '--dir', project()], io)).toBe(0);
    expect(JSON.parse(output.out)).toMatchObject({ files: 1, problems: [] });
  });

  it('exits with 2 on usage errors', async () => {
    for (const args of [
      [],
      ['lint'],
      ['check', '--unknown'],
      ['check', '--fix', '--dir', project()],
    ]) {
      const { output, io } = capture();
      expect(await main(args, io)).toBe(2);
      expect(output.err).not.toBe('');
    }
    const help = capture();
    expect(await main(['--help'], help.io)).toBe(0);
    expect(help.output.out).toContain('Usage: open-editor-guide check');
  });
});
