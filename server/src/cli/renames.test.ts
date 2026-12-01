import { describe, expect, it } from 'vitest';

import { findRenames, suggestPath } from './renames';
import { lookupOf, type Model, type ProjectSchema } from './schema-files';

const projectSchema = (
  article: Model['attributes'],
  seo: Model['attributes'] = { metaTitle: { type: 'string' } }
): ProjectSchema => ({
  contentTypes: { 'api::article.article': { kind: 'collectionType', attributes: article } },
  components: { 'shared.seo': { attributes: seo } },
  unreadable: [],
  problems: [],
});

const BEFORE = projectSchema({
  title: { type: 'string' },
  author: { type: 'relation', relation: 'manyToOne', target: 'api::author.author' },
  seo: { type: 'component', component: 'shared.seo' },
});

describe('renamed fields', () => {
  it('pairs a removed and an added field of the same kind', () => {
    const after = projectSchema({
      headline: { type: 'string' },
      author: { type: 'relation', relation: 'manyToOne', target: 'api::author.author' },
      seo: { type: 'component', component: 'shared.seo' },
    });
    const renames = findRenames(BEFORE, after);

    expect(renames).toEqual(
      new Map([['api::article.article', new Map([['title', ['headline']]])]])
    );
    expect(suggestPath('api::article.article', 'title', lookupOf(after), renames)).toEqual({
      kind: 'renamed',
      path: 'headline',
    });
  });

  it('does not pair fields of another kind or relations to another target', () => {
    const after = projectSchema({
      headline: { type: 'text' },
      writer: { type: 'relation', relation: 'manyToOne', target: 'api::person.person' },
      seo: { type: 'component', component: 'shared.seo' },
    });
    const renames = findRenames(BEFORE, after);

    expect(renames).toEqual(new Map());
    expect(suggestPath('api::article.article', 'title', lookupOf(after), renames)).toBeUndefined();
  });

  it('follows renamed components and renamed fields inside them', () => {
    const before = projectSchema(
      { seo: { type: 'component', component: 'shared.seo' } },
      { metaTitle: { type: 'string' } }
    );
    const after = projectSchema(
      { metadata: { type: 'component', component: 'shared.seo' } },
      { title: { type: 'string' } }
    );

    expect(
      suggestPath(
        'api::article.article',
        'seo.metaTitle',
        lookupOf(after),
        findRenames(before, after)
      )
    ).toEqual({ kind: 'renamed', path: 'metadata.title' });
  });

  it('offers every candidate when a rename is ambiguous', () => {
    const twoNew = projectSchema({
      headline: { type: 'string' },
      subtitle: { type: 'string' },
      author: { type: 'relation', relation: 'manyToOne', target: 'api::author.author' },
      seo: { type: 'component', component: 'shared.seo' },
    });
    expect(
      suggestPath('api::article.article', 'title', lookupOf(twoNew), findRenames(BEFORE, twoNew))
    ).toEqual({ kind: 'ambiguous', paths: ['headline', 'subtitle'] });

    const before = projectSchema({ title: { type: 'string' }, teaser: { type: 'string' } });
    const oneNew = projectSchema({ headline: { type: 'string' } });
    expect(
      suggestPath('api::article.article', 'title', lookupOf(oneNew), findRenames(before, oneNew))
    ).toEqual({ kind: 'ambiguous', paths: ['headline'] });
  });
});
