import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** Test helpers: small Strapi projects on disk, optionally inside a Git repository. */

export const ARTICLE = {
  kind: 'collectionType',
  collectionName: 'articles',
  info: { singularName: 'article', pluralName: 'articles', displayName: 'Article' },
  attributes: {
    title: { type: 'string' },
    seo: { type: 'component', component: 'shared.seo', repeatable: false },
    cover: { type: 'media', multiple: false },
  },
};

export const SEO = {
  collectionName: 'components_shared_seos',
  info: { displayName: 'Seo' },
  attributes: { metaTitle: { type: 'string' } },
};

export const ARTICLE_TOUR = {
  formatVersion: 1,
  id: 'article-basics',
  kind: 'contentType',
  contentType: 'api::article.article',
  title: { en: 'Article' },
  ignoredFields: ['cover'],
  steps: [
    {
      id: 'title',
      target: { type: 'field', field: 'title' },
      title: { en: 'T' },
      body: { en: 'B' },
    },
    {
      id: 'seo',
      target: { type: 'field', field: 'seo.metaTitle' },
      title: { en: 'S' },
      body: { en: 'B' },
    },
  ],
};

export const writeJson = (root: string, path: string, value: unknown) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};

/** A project with Article, the Seo component and the article tour; returns its folder. */
export const createProject = (root = mkdtempSync(join(tmpdir(), 'oeg-cli-'))) => {
  writeJson(root, 'package.json', { name: 'app', private: true });
  writeJson(root, 'src/api/article/content-types/article/schema.json', ARTICLE);
  writeJson(root, 'src/components/shared/seo.json', SEO);
  writeJson(root, 'src/open-editor-guide/tours/article-basics.json', ARTICLE_TOUR);
  return root;
};

/** Runs Git without the user's hooks, signing or identity. */
export const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    'git',
    [
      '-c',
      'core.hooksPath=/dev/null',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.com',
      ...args,
    ],
    { cwd, encoding: 'utf8' }
  );

/** A Git repository with the project in a subfolder, as in a monorepo, and one commit. */
export const createRepository = () => {
  const repository = mkdtempSync(join(tmpdir(), 'oeg-git-'));
  const project = createProject(join(repository, 'app'));
  git(repository, 'init', '-q', '-b', 'main');
  git(repository, 'add', '.');
  git(repository, 'commit', '-q', '--no-verify', '-m', 'init');
  return { repository, project };
};
