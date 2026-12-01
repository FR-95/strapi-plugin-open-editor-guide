import { describe, expect, it } from 'vitest';

import { locationPath, segmentSteps, segmentsOf } from './scenario';
import type { ScenarioStep, ScenarioTour, StepLocation } from './types';

const at = (view: StepLocation['view'], contentType: string): StepLocation => ({
  view,
  contentType,
});

const step = (id: string, location: StepLocation): ScenarioStep => ({
  id,
  location,
  target: { type: 'none' },
  title: { en: `Title ${id}`, de: `Titel ${id}` },
  body: { en: `Body ${id}` },
});

const GLOBAL = at('edit', 'api::global.global');
const ARTICLES = at('list', 'api::article.article');
const ARTICLE = at('edit', 'api::article.article');

const tour: ScenarioTour = {
  id: 'website-setup',
  version: 1,
  kind: 'scenario',
  title: { en: 'Set up the website' },
  position: 0,
  enabled: true,
  steps: [
    step('site-name', GLOBAL),
    step('favicon', GLOBAL),
    step('articles', ARTICLES),
    step('article-title', ARTICLE),
    step('publish', ARTICLE),
  ],
  contentTypes: {
    'api::global.global': { kind: 'singleType', displayName: 'Global', canCreate: false },
    'api::article.article': { kind: 'collectionType', displayName: 'Article', canCreate: true },
  },
};

const labels = {
  progress: '{{current}} of {{total}}',
  continueTo: (name: string) => `Continue: ${name}`,
};

describe('scenario segments', () => {
  it('groups consecutive steps at the same location', () => {
    expect(
      segmentsOf(tour).map(({ location, steps, first }) => ({
        location,
        ids: steps.map((item) => item.id),
        first,
      }))
    ).toEqual([
      { location: GLOBAL, ids: ['site-name', 'favicon'], first: 0 },
      { location: ARTICLES, ids: ['articles'], first: 2 },
      { location: ARTICLE, ids: ['article-title', 'publish'], first: 3 },
    ]);
  });

  it('numbers steps across the tour and names the next view on the last step', () => {
    const first = segmentSteps(tour, 0, 'de', labels);
    expect(first.map(({ title, progress, doneLabel }) => ({ title, progress, doneLabel }))).toEqual(
      [
        { title: 'Titel site-name', progress: '1 of 5', doneLabel: undefined },
        { title: 'Titel favicon', progress: '2 of 5', doneLabel: 'Continue: Article' },
      ]
    );
    const last = segmentSteps(tour, 2, 'en', labels);
    expect(last.map(({ progress, doneLabel }) => ({ progress, doneLabel }))).toEqual([
      { progress: '4 of 5', doneLabel: undefined },
      { progress: '5 of 5', doneLabel: undefined },
    ]);
  });
});

describe('locationPath', () => {
  it('opens the list, the create view or the single type', () => {
    expect(locationPath(ARTICLES, undefined)).toBe(
      '/content-manager/collection-types/api::article.article'
    );
    expect(locationPath(ARTICLE, tour.contentTypes?.['api::article.article'])).toBe(
      '/content-manager/collection-types/api::article.article/create'
    );
    expect(locationPath(GLOBAL, tour.contentTypes?.['api::global.global'])).toBe(
      '/content-manager/single-types/api::global.global'
    );
    expect(
      locationPath(ARTICLE, { kind: 'collectionType', displayName: 'Article', canCreate: false })
    ).toBe('/content-manager/collection-types/api::article.article');
  });
});
