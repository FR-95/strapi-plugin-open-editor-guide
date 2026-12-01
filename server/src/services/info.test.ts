import { describe, expect, it } from 'vitest';

import pkg from '../../../package.json';
import info from './info';

describe('info service', () => {
  it('reports the version of the installed plugin package', () => {
    expect(info().getInfo()).toEqual({ version: pkg.version });
  });
});
