import { describe, expect, it } from 'vitest';

import {
  changeKind,
  emptyHint,
  emptyStep,
  emptyTour,
  fieldOptions,
  itemsOf,
  languagesOf,
  moveItem,
  stepsFromLayout,
  toPayload,
  toPreviewTour,
} from './draft';
import type { BuilderSchema, ContentTypeDraft } from './types';

const schema: BuilderSchema = {
  contentTypes: [
    {
      uid: 'api::article.article',
      kind: 'collectionType',
      displayName: 'Article',
      attributes: [
        { name: 'title', type: 'string' },
        { name: 'seo', type: 'component', component: 'shared.seo' },
        { name: 'blocks', type: 'dynamiczone', components: ['shared.quote'] },
      ],
    },
  ],
  components: {
    'shared.seo': {
      uid: 'shared.seo',
      displayName: 'Seo',
      attributes: [{ name: 'metaTitle', type: 'string' }],
    },
  },
  roles: [{ code: 'strapi-editor', name: 'Editor' }],
};

const draft = (overrides: Partial<ContentTypeDraft> = {}): ContentTypeDraft => ({
  ...emptyTour('api::article.article'),
  id: ' article-basics ',
  title: { en: ' Article ', de: '' },
  steps: [
    {
      id: 'title',
      target: { type: 'field', field: 'title' },
      title: { en: 'Title', de: 'Titel' },
      body: { en: 'Body', de: '  ' },
    },
  ],
  ...overrides,
});

describe('builder drafts', () => {
  it('creates numbered steps without reusing IDs', () => {
    expect(emptyStep([]).id).toBe('step-1');
    expect(emptyStep([emptyStep([]), { ...emptyStep([]), id: 'step-2' }]).id).toBe('step-3');
  });

  it('moves items within the list only', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    const items = ['a', 'b'];
    expect(moveItem(items, 0, -1)).toBe(items);
    expect(moveItem(items, 1, 1)).toBe(items);
  });

  it('offers English and German plus every language a tour already has', () => {
    expect(languagesOf(draft({ summary: { fr: 'Résumé' } }))).toEqual(['en', 'de', 'fr']);
  });

  it('lists fields and the fields of components, but not inside dynamic zones', () => {
    expect(fieldOptions(schema, 'api::article.article')).toEqual([
      { value: 'title', label: 'title' },
      { value: 'seo', label: 'seo' },
      { value: 'seo.metaTitle', label: 'seo › metaTitle' },
      { value: 'blocks', label: 'blocks' },
    ]);
    expect(fieldOptions(schema, 'api::missing.missing')).toEqual([]);
  });

  it('trims texts, drops empty languages and leaves out empty optional texts', () => {
    const payload = toPayload(draft({ summary: { en: ' ' } }));
    expect(payload).toMatchObject({
      formatVersion: 1,
      id: 'article-basics',
      title: { en: 'Article' },
      summary: undefined,
      steps: [{ id: 'title', title: { en: 'Title', de: 'Titel' }, body: { en: 'Body' } }],
    });
    expect(JSON.parse(JSON.stringify(payload))).not.toHaveProperty('summary');
    expect('steps' in payload && payload.steps[0]).not.toHaveProperty('placement');
  });

  it('turns a draft into a runnable tour for the preview', () => {
    const tour = toPreviewTour(draft({ $schema: './schema.json' }), schema);
    expect(tour).not.toHaveProperty('$schema');
    expect(tour).not.toHaveProperty('formatVersion');
    expect(tour).toMatchObject({ id: 'article-basics', contentType: 'api::article.article' });
  });

  it('suggests steps for layout fields without a step, except ignored ones', () => {
    const existing = draft().steps;
    const layout = [
      { name: 'title', label: 'Title', type: 'string' },
      { name: 'publishedOn', label: 'Published on', hint: 'Shown above the text', type: 'date' },
      { name: 'seo', label: '', type: 'component' },
      { name: 'internal', label: 'Internal', type: 'string' },
    ];
    expect(stepsFromLayout(existing, layout, 'de', ['internal'])).toEqual([
      {
        id: 'field-publishedon',
        target: { type: 'field', field: 'publishedOn' },
        title: { de: 'Published on' },
        body: { de: 'Shown above the text' },
      },
      { id: 'field-seo', target: { type: 'field', field: 'seo' }, title: { de: 'seo' }, body: {} },
    ]);
  });

  it('keeps suggested step IDs unique', () => {
    const existing = [{ ...draft().steps[0], id: 'field-seo', target: { type: 'none' as const } }];
    const [step] = stepsFromLayout(
      existing,
      [{ name: 'seo', label: 'SEO', type: 'component' }],
      'en',
      []
    );
    expect(step.id).toBe('field-seo-2');
  });

  it('gives steps of use case tours a location', () => {
    const location = { view: 'list' as const, contentType: 'api::article.article' };
    expect(emptyStep([], location)).toEqual({
      id: 'step-1',
      location,
      target: { type: 'none' },
      title: {},
      body: {},
    });
  });

  it('turns a content type tour into a use case and back, keeping texts and steps', () => {
    const scenario = changeKind(draft(), 'scenario', 'api::global.global');
    expect(scenario).toMatchObject({ kind: 'scenario', title: { en: ' Article ', de: '' } });
    expect(scenario).not.toHaveProperty('contentType');
    expect(itemsOf(scenario)[0]).toMatchObject({
      id: 'title',
      location: { view: 'edit', contentType: 'api::article.article' },
    });

    const back = changeKind(scenario, 'contentType', 'api::global.global');
    expect(back).toMatchObject({ kind: 'contentType', contentType: 'api::article.article' });
    expect(itemsOf(back)[0]).not.toHaveProperty('location');
  });

  it('previews a use case tour with the content types of its locations', () => {
    const scenario = changeKind(draft(), 'scenario', 'api::article.article');
    expect(toPreviewTour(scenario, schema).contentTypes).toEqual({
      'api::article.article': { kind: 'collectionType', displayName: 'Article', canCreate: true },
    });
  });

  it('turns a tour into field hints, keeping steps with an element and their texts', () => {
    const tour = draft({
      steps: [
        { id: 'intro', target: { type: 'none' }, title: { en: 'Hello' }, body: { en: 'Hi' } },
        {
          id: 'title',
          target: { type: 'field', field: 'title' },
          title: {},
          body: { en: 'Short' },
          placement: 'left',
        },
      ],
    });
    const hints = changeKind(tour, 'hints', 'api::global.global');

    expect(hints).toEqual({
      formatVersion: 1,
      $schema: undefined,
      id: ' article-basics ',
      version: 1,
      enabled: true,
      roles: undefined,
      kind: 'hints',
      contentType: 'api::article.article',
      hints: [
        {
          id: 'title',
          target: { type: 'field', field: 'title' },
          body: { en: 'Short' },
          placement: 'left',
        },
      ],
    });
    expect(changeKind(hints, 'contentType', 'api::global.global')).toMatchObject({
      kind: 'contentType',
      contentType: 'api::article.article',
      title: {},
      steps: [{ id: 'title', title: {}, body: { en: 'Short' } }],
    });
  });

  it('writes hints files without tour fields and leaves out an empty hint title', () => {
    const hints = changeKind(draft(), 'hints', 'api::article.article');
    const added = { ...emptyHint([], 'title'), body: { en: ' Body ' } };
    expect(added.id).toBe('hint-1');
    const payload = toPayload({ ...hints, hints: [{ ...added, title: { en: ' ' } }] } as never);
    expect(payload).toEqual({
      formatVersion: 1,
      id: 'article-basics',
      version: 1,
      kind: 'hints',
      contentType: 'api::article.article',
      enabled: true,
      hints: [{ id: 'hint-1', target: { type: 'field', field: 'title' }, body: { en: 'Body' } }],
    });
  });
});
