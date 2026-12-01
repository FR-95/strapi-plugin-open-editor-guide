import { describe, expect, it } from 'vitest';

import { parseTour, type Tour } from './format';
import { findReferenceProblems, type SchemaLookup } from './references';

const schema: SchemaLookup = {
  contentType: (uid) =>
    uid === 'api::article.article'
      ? {
          attributes: {
            title: { type: 'string' },
            seo: { type: 'component', component: 'shared.seo' },
            legacy: { type: 'component', component: 'shared.removed' },
            blocks: { type: 'dynamiczone' },
          },
        }
      : undefined,
  component: (uid) =>
    uid === 'shared.seo' ? { attributes: { metaTitle: { type: 'string' } } } : undefined,
};

const tourWithFields = (fields: string[], ignoredFields: string[] = []): Tour => {
  const result = parseTour({
    formatVersion: 1,
    id: 'article-basics',
    kind: 'contentType',
    contentType: 'api::article.article',
    title: { en: 'Article' },
    ignoredFields,
    steps: fields.map((field, index) => ({
      id: `step-${index}`,
      target: { type: 'field', field },
      title: { en: field },
      body: { en: field },
    })),
  });
  if (!result.success) {
    throw new Error(result.errors.join('\n'));
  }
  return result.tour;
};

describe('findReferenceProblems', () => {
  it('accepts existing fields, component fields and a dynamic zone itself', () => {
    expect(
      findReferenceProblems(tourWithFields(['title', 'seo', 'seo.metaTitle', 'blocks']), schema)
    ).toEqual([]);
  });

  it('reports fields that do not exist', () => {
    expect(
      findReferenceProblems(tourWithFields(['subtitle', 'seo.keywords'], ['summary']), schema)
    ).toEqual([
      'Step "step-0": Field "subtitle" does not exist',
      'Step "step-1": Field "seo.keywords" does not exist',
      'ignoredFields: Field "summary" does not exist',
    ]);
  });

  it('reports paths into dynamic zones, plain fields and missing components', () => {
    expect(
      findReferenceProblems(tourWithFields(['blocks.body', 'title.length', 'legacy.name']), schema)
    ).toEqual([
      'Step "step-0": "blocks" is a dynamic zone; a step can point to the zone, not to fields inside it',
      'Step "step-1": "title" has no nested fields',
      'Step "step-2": Component "shared.removed" of "legacy" does not exist',
    ]);
  });

  it('reports a missing content type once', () => {
    const tour = { ...tourWithFields(['title']), contentType: 'api::page.page' };
    expect(findReferenceProblems(tour, schema)).toEqual([
      'Content type "api::page.page" does not exist',
    ]);
  });
});
