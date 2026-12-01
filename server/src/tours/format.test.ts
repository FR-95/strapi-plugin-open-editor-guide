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
    expect(result.success && result.tour.kind !== 'hints' && result.tour.steps[0].body.en).toBe(
      '<img src=x onerror=alert(1)>'
    );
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

describe('parseTour with scenarios', () => {
  const scenario = () => ({
    formatVersion: 1,
    id: 'website-setup',
    kind: 'scenario',
    title: { en: 'Set up the website' },
    roles: ['strapi-editor'],
    steps: [
      {
        id: 'site-name',
        location: { view: 'edit', contentType: 'api::global.global' },
        target: { type: 'field', field: 'siteName' },
        title: { en: 'Site name' },
        body: { en: 'Shown in the browser tab.' },
      },
      {
        id: 'new-article',
        location: { view: 'list', contentType: 'api::article.article' },
        target: { type: 'anchor', anchor: 'cm.list.create' },
        title: { en: 'New article' },
        body: { en: 'Create the first article.' },
      },
    ],
  });

  it('accepts steps with locations and roles, without content type fields', () => {
    const result = parseTour(scenario());
    expect(result.success).toBe(true);
    if (result.success && result.tour.kind === 'scenario') {
      expect(result.tour.steps[1].location).toEqual({
        view: 'list',
        contentType: 'api::article.article',
      });
      expect(result.tour).not.toHaveProperty('autoFields');
    }
  });

  it('requires a location for each step and at least one step', () => {
    const tour = scenario();
    const { location: _location, ...withoutLocation } = tour.steps[0];
    expect(errorsOf({ ...tour, steps: [withoutLocation] })[0]).toMatch(/^steps\.0\.location:/);
    expect(errorsOf({ ...tour, steps: [] })[0]).toMatch(/^steps:/);
  });

  it('keeps content type fields and locations apart', () => {
    expect(errorsOf({ ...scenario(), contentType: 'api::article.article' })).toEqual([
      expect.stringContaining('contentType'),
    ]);
    expect(errorsOf({ ...scenario(), autoStart: true })).toEqual([
      expect.stringContaining('autoStart'),
    ]);
    const tour = minimalTour();
    tour.steps = [
      { ...tour.steps[0], location: scenario().steps[0].location },
    ] as unknown as typeof tour.steps;
    expect(errorsOf(tour)).toEqual([expect.stringContaining('location')]);
  });

  it('accepts only known views and role codes', () => {
    const tour = scenario();
    tour.steps[0].location = { view: 'settings', contentType: 'api::global.global' };
    expect(errorsOf(tour)[0]).toMatch(/^steps\.0\.location\.view:/);
    expect(errorsOf({ ...scenario(), roles: ['Editors'] })[0]).toMatch(/^roles\.0:/);
  });
});

describe('parseTour with hints', () => {
  const hintsFile = (hints: unknown[]) => ({
    formatVersion: 1,
    id: 'article-hints',
    kind: 'hints',
    contentType: 'api::article.article',
    hints,
  });
  const hint = (id: string, target: unknown = { type: 'field', field: 'slug' }) => ({
    id,
    target,
    body: { en: 'Generated from the title.' },
  });

  it('accepts hints without a title and applies the defaults', () => {
    const result = parseTour(hintsFile([hint('slug')]));
    expect(result).toEqual({
      success: true,
      tour: {
        formatVersion: 1,
        id: 'article-hints',
        version: 1,
        kind: 'hints',
        contentType: 'api::article.article',
        enabled: true,
        hints: [hint('slug')],
      },
    });
  });

  it('requires a target with an element, at least one hint and unique IDs', () => {
    expect(errorsOf(hintsFile([hint('slug', { type: 'none' })]))).toEqual([
      expect.stringMatching(/^hints\.0\.target\.type/),
    ]);
    expect(errorsOf(hintsFile([]))).toEqual([expect.stringMatching(/^hints/)]);
    expect(errorsOf(hintsFile([hint('slug'), hint('slug')]))).toEqual([
      'hints.1.id: Duplicate hint ID "slug"',
    ]);
  });

  it('keeps tour fields out of hints files', () => {
    expect(errorsOf({ ...hintsFile([hint('slug')]), title: { en: 'Hints' } })).toEqual([
      expect.stringMatching(/title/),
    ]);
  });
});
