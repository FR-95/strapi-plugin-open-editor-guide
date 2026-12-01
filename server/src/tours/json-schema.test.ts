import { describe, expect, it } from 'vitest';

import { JSON_SCHEMA_FILE, tourJsonSchema } from './json-schema';

describe('tour JSON schema', () => {
  // Regenerate with: npm run schema -w strapi-plugin-open-editor-guide
  it('matches the published tour.schema.json', async () => {
    await expect(`${JSON.stringify(tourJsonSchema(), null, 2)}\n`).toMatchFileSnapshot(
      `../../../${JSON_SCHEMA_FILE}`
    );
  });

  it('describes both kinds with their required fields and rejects unknown ones', () => {
    const schema = tourJsonSchema() as {
      oneOf: Array<{
        required: string[];
        additionalProperties: boolean;
        properties: Record<string, { const?: string; pattern?: string; default?: unknown }>;
      }>;
    };
    const kind = (name: string) =>
      schema.oneOf.find((option) => option.properties.kind.const === name);
    expect(kind('contentType')?.required).toEqual([
      'formatVersion',
      'id',
      'kind',
      'contentType',
      'title',
      'steps',
    ]);
    expect(kind('scenario')?.required).toEqual(['formatVersion', 'id', 'kind', 'title', 'steps']);
    for (const option of schema.oneOf) {
      expect(option.additionalProperties).toBe(false);
      expect(option.properties.id.pattern).toBe('^[a-z0-9]+(?:-[a-z0-9]+)*$');
    }
    expect(kind('contentType')?.properties.autoFields.default).toBe(true);
  });
});
