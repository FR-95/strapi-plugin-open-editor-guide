import { describe, expect, it } from 'vitest';

import { buildSteps } from './steps';
import { localize } from './text';
import type { ContentTypeTour, LayoutField, TourStep } from './types';

const step = (id: string, target: TourStep['target']): TourStep => ({
  id,
  target,
  title: { en: `Title ${id}`, de: `Titel ${id}` },
  body: { en: `Body ${id}` },
});

const tour = (steps: TourStep[], overrides: Partial<ContentTypeTour> = {}): ContentTypeTour => ({
  id: 'article-basics',
  version: 1,
  kind: 'contentType',
  contentType: 'api::article.article',
  title: { en: 'Article' },
  position: 0,
  enabled: true,
  autoStart: false,
  autoFields: true,
  ignoredFields: [],
  steps,
  ...overrides,
});

const layout: LayoutField[] = [
  { name: 'title', label: 'Title', hint: 'The heading', type: 'string' },
  { name: 'cover', label: 'Cover', type: 'media' },
  { name: 'seo', label: 'SEO', type: 'component' },
  { name: 'category', label: 'Category', hint: 'Where it is listed', type: 'relation' },
];

describe('buildSteps', () => {
  const steps = [
    step('welcome', { type: 'none' }),
    step('locale', { type: 'anchor', anchor: 'cm.locale' }),
    step('category', { type: 'field', field: 'category' }),
    step('save', { type: 'anchor', anchor: 'cm.entryActions' }),
    step('seo-title', { type: 'field', field: 'seo.metaTitle' }),
    step('title', { type: 'field', field: 'title' }),
  ];

  it('orders field steps by layout, adds automatic steps and keeps intro and outro', () => {
    expect(buildSteps(tour(steps), layout, 'en').map((built) => built.id)).toEqual([
      'welcome',
      'locale',
      'title',
      'auto-cover',
      'seo-title',
      'category',
      'save',
    ]);
  });

  it('uses label and description for automatic steps, as plain text', () => {
    const auto = buildSteps(tour([]), layout, 'en');
    expect(auto[0]).toMatchObject({
      id: 'auto-title',
      title: 'Title',
      body: 'The heading',
      plainBody: true,
    });
    expect(auto[1]).toMatchObject({ id: 'auto-cover', title: 'Cover', body: undefined });
  });

  it('leaves out ignored fields and all automatic steps when autoFields is off', () => {
    const ignored = buildSteps(tour([], { ignoredFields: ['cover', 'seo'] }), layout, 'en');
    expect(ignored.map((built) => built.id)).toEqual(['auto-title', 'auto-category']);

    const withoutAuto = buildSteps(tour(steps, { autoFields: false }), layout, 'en');
    expect(withoutAuto.map((built) => built.id)).toEqual([
      'welcome',
      'locale',
      'title',
      'seo-title',
      'category',
      'save',
    ]);
  });

  it('keeps field steps whose field is not in the layout, after the layout fields', () => {
    const built = buildSteps(
      tour([step('hidden', { type: 'field', field: 'internal' })]),
      layout,
      'en'
    );
    expect(built.map((item) => item.id).at(-1)).toBe('hidden');
  });

  it('keeps the file order without a layout', () => {
    expect(buildSteps(tour(steps), undefined, 'en').map((built) => built.id)).toEqual(
      steps.map((item) => item.id)
    );
  });

  it('uses the texts of the admin language and attaches layout information', () => {
    const [welcome, , title] = buildSteps(tour(steps), layout, 'de');
    expect(welcome).toMatchObject({ title: 'Titel welcome', body: 'Body welcome' });
    expect(title.field).toEqual(layout[0]);
  });
});

describe('localize', () => {
  const text = { en: 'Hello', de: 'Hallo', 'fr-CA': 'Bonjour' };

  it('prefers the exact locale, then the language, then English, then the first text', () => {
    expect(localize(text, 'de')).toBe('Hallo');
    expect(localize(text, 'de-CH')).toBe('Hallo');
    expect(localize(text, 'fr')).toBe('Bonjour');
    expect(localize(text, 'it')).toBe('Hello');
    expect(localize({ es: 'Hola' }, 'it')).toBe('Hola');
    expect(localize(undefined, 'en')).toBeUndefined();
  });
});
