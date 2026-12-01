import { describe, expect, it } from 'vitest';

import { JSON_SCHEMA_FILE, tourJsonSchema } from './json-schema';

describe('tour JSON schema', () => {
  // Regenerate with: npm run schema -w strapi-plugin-open-editor-guide
  it('matches the published tour.schema.json', async () => {
    await expect(`${JSON.stringify(tourJsonSchema(), null, 2)}\n`).toMatchFileSnapshot(
      `../../../${JSON_SCHEMA_FILE}`
    );
  });

  it('describes the required fields and rejects unknown ones', () => {
    const schema = tourJsonSchema() as {
      required: string[];
      additionalProperties: boolean;
      properties: Record<string, { pattern?: string; default?: unknown }>;
    };
    expect(schema.required).toEqual([
      'formatVersion',
      'id',
      'kind',
      'contentType',
      'title',
      'steps',
    ]);
    expect(schema.additionalProperties).toBe(false);
    expect(schema.properties.id.pattern).toBe('^[a-z0-9]+(?:-[a-z0-9]+)*$');
    expect(schema.properties.autoFields.default).toBe(true);
  });
});
