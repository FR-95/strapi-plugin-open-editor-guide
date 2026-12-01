import { describe, expect, it } from 'vitest';

import { prefixTranslations } from './getTranslation';

describe('prefixTranslations', () => {
  it('scopes every key to the plugin', () => {
    expect(prefixTranslations({ 'menu.label': 'Guided Tours' })).toEqual({
      'open-editor-guide.menu.label': 'Guided Tours',
    });
  });
});
