import { describe, expect, it } from 'vitest';

import { findStructureProblem, LIMITS, parseTour } from './format';

const minimalTour = () => ({
  formatVersion: 1,
  id: 'article-basics',
  kind: 'contentType',
  contentType: 'api::article.article',
  title: { en: 'Writing an article', de: 'Einen Artikel schreiben' },
  steps: [
    {
      id: 'title',
      target: { type: 'field', field: 'title' },
      title: { en: 'Title' },
      body: { en: 'A short, precise title.' },
    },
  ],
});

const errorsOf = (value: unknown) => {
  const result = parseTour(value);
  return result.success ? [] : result.errors;
};

describe('parseTour', () => {
  it('accepts a minimal tour and applies the defaults', () => {
    const result = parseTour(minimalTour());
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.tour).toMatchObject({
        version: 1,
        position: 0,
        enabled: true,
        autoStart: false,
        autoFields: true,
        ignoredFields: [],
      });
    }
  });

  it('accepts every target type and a nested field path', () => {
    const tour = minimalTour();
    tour.steps = [
      { id: 'intro', target: { type: 'none' }, title: { en: 'Hi' }, body: { en: 'Welcome' } },
      {
        id: 'seo',
        target: { type: 'field', field: 'seo.metaTitle' },
        title: { en: 'SEO' },
        body: { en: 'Search' },
      },
      {
        id: 'locale',
        target: { type: 'anchor', anchor: 'cm.locale' },
        title: { en: 'Language' },
        body: { en: 'Switch' },
      },
      {
        id: 'save',
        target: { type: 'selector', selector: 'button[type="submit"]' },
        title: { en: 'Save' },
        body: { en: 'Done' },
      },
    ] as typeof tour.steps;
    expect(errorsOf(tour)).toEqual([]);
  });

  it('rejects unknown keys, so typos do not pass silently', () => {
    expect(errorsOf({ ...minimalTour(), autostart: true })).toEqual([
      expect.stringContaining('autostart'),
    ]);
  });

  it('rejects an unsupported format version', () => {
    expect(errorsOf({ ...minimalTour(), formatVersion: 2 })[0]).toMatch(/^formatVersion:/);
  });

  it('rejects IDs that are not lowercase with single hyphens', () => {
    for (const id of ['Article', 'article_basics', '-article', 'article--basics', '../etc']) {
      expect(errorsOf({ ...minimalTour(), id })[0]).toMatch(/^id:/);
    }
  });

  it('rejects content types outside api:: and plugin::', () => {
    expect(errorsOf({ ...minimalTour(), contentType: 'admin::user' })[0]).toMatch(/^contentType:/);
  });

  it('rejects duplicate step IDs', () => {
    const tour = minimalTour();
    tour.steps.push({ ...tour.steps[0] });
    expect(errorsOf(tour)).toEqual(['steps.1.id: Duplicate step ID "title"']);
  });

  it('requires at least one language and valid locale codes', () => {
    expect(errorsOf({ ...minimalTour(), title: {} })[0]).toMatch(/^title:/);
    expect(errorsOf({ ...minimalTour(), title: { German: 'Titel' } })[0]).toMatch(/^title/);
  });

  it('rejects empty and too long texts', () => {
    expect(errorsOf({ ...minimalTour(), title: { en: '   ' } })[0]).toMatch(/^title\.en:/);
    const body = 'x'.repeat(LIMITS.bodyLength + 1);
    const tour = minimalTour();
    tour.steps[0].body = { en: body };
    expect(errorsOf(tour)[0]).toMatch(/^steps\.0\.body\.en:/);
  });

  it('keeps step texts as plain strings, without interpreting HTML', () => {
    const tour = minimalTour();
    tour.steps[0].body = { en: '<img src=x onerror=alert(1)>' };
    const result = parseTour(tour);
    expect(result.success && result.tour.steps[0].body.en).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('findStructureProblem', () => {
  it('rejects lists longer than the limit before validation', () => {
    const steps = Array.from({ length: LIMITS.listItems + 1 }, () => ({}));
    expect(findStructureProblem({ steps })).toMatch(/more than 200 entries/);
    expect(errorsOf({ ...minimalTour(), steps })).toEqual([
      expect.stringMatching(/more than 200 entries/),
    ]);
  });

  it('rejects deep nesting', () => {
    let value: unknown = 'leaf';
    for (let level = 0; level <= LIMITS.depth + 1; level++) {
      value = { value };
    }
    expect(findStructureProblem(value)).toMatch(/nested deeper/);
  });

  it('accepts a regular tour', () => {
    expect(findStructureProblem(minimalTour())).toBeUndefined();
  });
});
