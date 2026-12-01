import { describe, expect, it } from 'vitest';

import { parseTour, type TourFile } from './format';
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

const tourWithFields = (fields: string[], ignoredFields: string[] = []): TourFile => {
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

describe('findReferenceProblems for scenarios', () => {
  const models: Record<string, { kind: string; attributes: Record<string, { type: string }> }> = {
    'api::article.article': { kind: 'collectionType', attributes: { title: { type: 'string' } } },
    'api::global.global': { kind: 'singleType', attributes: { siteName: { type: 'string' } } },
  };
  const scenarioSchema: SchemaLookup = {
    contentType: (uid) => models[uid],
    component: () => undefined,
  };

  const scenario = (
    steps: Array<{ view: string; contentType: string; field?: string }>
  ): TourFile => {
    const result = parseTour({
      formatVersion: 1,
      id: 'setup',
      kind: 'scenario',
      title: { en: 'Setup' },
      steps: steps.map(({ view, contentType, field }, index) => ({
        id: `step-${index}`,
        location: { view, contentType },
        target: field ? { type: 'field', field } : { type: 'none' },
        title: { en: 'Title' },
        body: { en: 'Body' },
      })),
    });
    if (!result.success) {
      throw new Error(result.errors.join('\n'));
    }
    return result.tour;
  };

  it('checks fields against the content type of each location', () => {
    const tour = scenario([
      { view: 'edit', contentType: 'api::global.global', field: 'siteName' },
      { view: 'edit', contentType: 'api::article.article', field: 'siteName' },
    ]);
    expect(findReferenceProblems(tour, scenarioSchema)).toEqual([
      'Step "step-1": Field "siteName" does not exist',
    ]);
  });

  it('reports missing content types and list views of single types', () => {
    const tour = scenario([
      { view: 'list', contentType: 'api::global.global' },
      { view: 'edit', contentType: 'api::page.page' },
    ]);
    expect(findReferenceProblems(tour, scenarioSchema)).toEqual([
      'Step "step-0": "api::global.global" is a single type and has no list view',
      'Step "step-1": Content type "api::page.page" does not exist',
    ]);
  });
});

describe('findReferenceProblems with hints', () => {
  it('checks the fields of hints against their content type', () => {
    const result = parseTour({
      formatVersion: 1,
      id: 'article-hints',
      kind: 'hints',
      contentType: 'api::article.article',
      hints: [
        { id: 'title', target: { type: 'field', field: 'title' }, body: { en: 'T' } },
        { id: 'meta', target: { type: 'field', field: 'seo.missing' }, body: { en: 'M' } },
        { id: 'locale', target: { type: 'anchor', anchor: 'cm.locale' }, body: { en: 'L' } },
      ],
    });
    if (!result.success) {
      throw new Error(result.errors.join('\n'));
    }
    expect(findReferenceProblems(result.tour, schema)).toEqual([
      'Hint "meta": Field "seo.missing" does not exist',
    ]);
  });
});
