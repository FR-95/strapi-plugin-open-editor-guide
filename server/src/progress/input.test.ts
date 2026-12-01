import { describe, expect, it } from 'vitest';

import { parseProgressInput, parseTourId } from './input';

describe('parseProgressInput', () => {
  it('accepts a status with an optional step', () => {
    expect(parseProgressInput({ tourVersion: 2, status: 'started', step: 'title' })).toEqual({
      tourVersion: 2,
      status: 'started',
      step: 'title',
    });
    expect(parseProgressInput({ tourVersion: 1, status: 'completed' })).toEqual({
      tourVersion: 1,
      status: 'completed',
    });
  });

  it('rejects unknown statuses, unknown keys and invalid versions', () => {
    for (const body of [
      { tourVersion: 1, status: 'done' },
      { tourVersion: 1, status: 'started', user: 7 },
      { tourVersion: 0, status: 'started' },
      { tourVersion: '1', status: 'started' },
      { tourVersion: 1, status: 'started', step: '../x' },
      null,
    ]) {
      expect(() => parseProgressInput(body)).toThrow('Invalid progress');
    }
  });
});

describe('parseTourId', () => {
  it('accepts tour IDs and rejects anything else', () => {
    expect(parseTourId('article-basics')).toBe('article-basics');
    for (const value of ['Article', '../etc/passwd', '', undefined, 'a'.repeat(65)]) {
      expect(() => parseTourId(value)).toThrow('Invalid tour ID');
    }
  });
});
