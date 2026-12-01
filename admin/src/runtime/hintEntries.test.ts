import { describe, expect, it } from 'vitest';

import { dismissedHints, visibleHints } from './hintEntries';
import type { HintsFile, ProgressEntry } from './types';

const file: HintsFile = {
  kind: 'hints',
  id: 'article-hints',
  version: 2,
  contentType: 'api::article.article',
  enabled: true,
  hints: [
    {
      id: 'slug',
      target: { type: 'field', field: 'slug' },
      body: { en: 'Generated from the title.', de: 'Aus dem Titel erzeugt.' },
    },
    {
      id: 'publish',
      target: { type: 'anchor', anchor: 'cm.entryActions' },
      title: { en: 'Publishing', de: 'Veröffentlichen' },
      body: { en: 'Editors see drafts only.' },
      placement: 'left',
    },
  ],
};

const progressOf = (tourVersion: number, dismissed: string[]): ProgressEntry[] => [
  {
    tour: 'article-hints',
    tourVersion,
    status: 'started',
    step: null,
    dismissed,
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const label = (name: string) => `Hint: ${name}`;

describe('field hints', () => {
  it('names each hint by its title, else by the field label from the layout', () => {
    const hints = visibleHints(
      [file],
      [],
      'de',
      [{ name: 'slug', label: 'URL-Name', type: 'uid' }],
      label
    );

    expect(hints).toEqual([
      {
        key: 'article-hints:slug',
        file: 'article-hints',
        id: 'slug',
        target: { type: 'field', field: 'slug' },
        title: '',
        body: 'Aus dem Titel erzeugt.',
        placement: undefined,
        field: { name: 'slug', label: 'URL-Name', type: 'uid' },
        label: 'Hint: URL-Name',
      },
      expect.objectContaining({
        id: 'publish',
        title: 'Veröffentlichen',
        body: 'Editors see drafts only.',
        placement: 'left',
        label: 'Hint: Veröffentlichen',
      }),
    ]);
  });

  it('leaves out hints the user dismissed in the current version of the file', () => {
    expect(dismissedHints(file, progressOf(2, ['slug']))).toEqual(['slug']);
    expect(
      visibleHints([file], progressOf(2, ['slug']), 'en', undefined, label).map((hint) => hint.id)
    ).toEqual(['publish']);
  });

  it('shows every hint again once the file has a higher version', () => {
    expect(dismissedHints(file, progressOf(1, ['slug', 'publish']))).toEqual([]);
    expect(visibleHints([file], progressOf(1, ['slug']), 'en', undefined, label)).toHaveLength(2);
  });
});
