import { z } from '@strapi/utils';

import { tourSchema } from './format';

export const JSON_SCHEMA_FILE = 'tour.schema.json';

/**
 * JSON Schema of a tour file for code editors. Generated from the Zod schema the server
 * validates with; rules across fields (unique step IDs, file name) are checked by the server only.
 */
export const tourJsonSchema = () => ({
  ...z.toJSONSchema(tourSchema, { io: 'input', unrepresentable: 'any' }),
  title: 'Open Editor Guide tour',
  description: 'A guided tour for editors in the Strapi admin panel; one file per tour.',
});
