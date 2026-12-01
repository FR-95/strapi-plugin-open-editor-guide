import { describe, expect, it } from 'vitest';
import de from './de.json';
import en from './en.json';

describe('translations', () => {
  it('have the same keys in every language', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it('use Swiss spelling in German', () => {
    const keysWithSharpS = Object.entries(de)
      .filter(([, text]) => text.includes('ß'))
      .map(([key]) => key);
    expect(keysWithSharpS).toEqual([]);
  });
});
