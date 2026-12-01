import { describe, expect, it } from 'vitest';

import {
  emptyStep,
  emptyTour,
  fieldOptions,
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
    expect(payload.steps[0]).not.toHaveProperty('placement');
  });

  it('turns a draft into a runnable tour for the preview', () => {
    const tour = toPreviewTour(draft({ $schema: './schema.json' }));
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
});
