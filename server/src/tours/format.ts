import { z } from '@strapi/utils';

export const FORMAT_VERSION = 1;

/** Upper bounds for tour files; they keep reading, validating and rendering cheap. */
export const LIMITS = {
  files: 500,
  fileBytes: 256 * 1024,
  depth: 12,
  listItems: 200,
  steps: 100,
  locales: 30,
  titleLength: 200,
  bodyLength: 4000,
} as const;

/** Tour and step IDs; a tour ID is also the file name. */
export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LOCALE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const CONTENT_TYPE_UID = /^(?:api|plugin)::[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9-]*$/;
const ATTRIBUTE_PATH = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*$/;
const ANCHOR = /^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)+$/;

/** IDs of tours and steps; tour IDs are also file names. */
export const idSchema = z
  .string()
  .max(64)
  .regex(
    ID_PATTERN,
    'Use lowercase letters, digits and single hyphens, for example article-basics'
  );
const id = idSchema;

const localizedText = (maxLength: number) =>
  z
    .record(
      z.string().regex(LOCALE, 'Use a locale code such as en, de or de-CH'),
      z.string().trim().min(1).max(maxLength)
    )
    .refine((value) => Object.keys(value).length >= 1, 'Provide the text in at least one language')
    .refine(
      (value) => Object.keys(value).length <= LIMITS.locales,
      `Provide at most ${LIMITS.locales} languages`
    );

const attributePath = z
  .string()
  .max(200)
  .regex(ATTRIBUTE_PATH, 'Use an attribute name or a path such as seo.metaTitle');

const fieldTarget = z.strictObject({ type: z.literal('field'), field: attributePath });
const anchorTarget = z.strictObject({
  type: z.literal('anchor'),
  anchor: z.string().max(100).regex(ANCHOR, 'Use a registered anchor such as cm.locale'),
});
const selectorTarget = z.strictObject({
  type: z.literal('selector'),
  selector: z.string().trim().min(1).max(500),
});

const target = z.discriminatedUnion('type', [
  fieldTarget,
  anchorTarget,
  selectorTarget,
  z.strictObject({ type: z.literal('none') }),
]);

/** A hint sits at an element; without one it has nowhere to appear. */
const hintTarget = z.discriminatedUnion('type', [fieldTarget, anchorTarget, selectorTarget]);

const placement = z.enum(['top', 'right', 'bottom', 'left']).optional();

const ROLE_CODE = /^[a-z0-9][a-z0-9-]*$/;

const contentTypeUid = z
  .string()
  .max(200)
  .regex(CONTENT_TYPE_UID, 'Use a content type UID such as api::article.article');

const stepFields = {
  target,
  title: localizedText(LIMITS.titleLength),
  body: localizedText(LIMITS.bodyLength),
  placement,
};

const step = z.strictObject({ id, ...stepFields });

/** Where a step of a scenario tour runs: the edit view or the list view of a content type. */
const location = z.strictObject({
  view: z.enum(['edit', 'list']),
  contentType: contentTypeUid,
});

const scenarioStep = z.strictObject({ id, location, ...stepFields });

/** Fields of both kinds, in the order the builder writes them. */
const head = {
  $schema: z.string().max(500).optional(),
  formatVersion: z.literal(FORMAT_VERSION),
  id,
  version: z.number().int().min(1).max(1_000_000).default(1),
};

const listing = {
  title: localizedText(LIMITS.titleLength),
  summary: localizedText(LIMITS.bodyLength).optional(),
  category: localizedText(LIMITS.titleLength).optional(),
  position: z.number().int().min(0).max(100_000).default(0),
  enabled: z.boolean().default(true),
};

/** Admin role codes, such as strapi-editor; without them, every user who may read the content. */
const roles = z
  .array(z.string().max(100).regex(ROLE_CODE, 'Use an admin role code such as strapi-editor'))
  .max(LIMITS.listItems)
  .optional();

const contentTypeTour = z.strictObject({
  ...head,
  kind: z.literal('contentType'),
  contentType: contentTypeUid,
  ...listing,
  autoStart: z.boolean().default(false),
  autoFields: z.boolean().default(true),
  ignoredFields: z.array(attributePath).max(LIMITS.listItems).default([]),
  roles,
  steps: z.array(step).max(LIMITS.steps),
});

const scenarioTour = z.strictObject({
  ...head,
  kind: z.literal('scenario'),
  ...listing,
  roles,
  steps: z.array(scenarioStep).min(1).max(LIMITS.steps),
});

const hint = z.strictObject({
  id,
  target: hintTarget,
  title: localizedText(LIMITS.titleLength).optional(),
  body: localizedText(LIMITS.bodyLength),
  placement,
});

/** Hints at fields of one edit view (ADR 0010); not a tour, but kept and edited like one. */
const hintsFile = z.strictObject({
  ...head,
  kind: z.literal('hints'),
  contentType: contentTypeUid,
  enabled: z.boolean().default(true),
  roles,
  hints: z.array(hint).min(1).max(LIMITS.steps),
});

/** Every kind of file in the tours folder. */
export const tourSchema = z
  .discriminatedUnion('kind', [contentTypeTour, scenarioTour, hintsFile])
  .superRefine((file, context) => {
    const [key, label, items]: [string, string, Array<{ id: string }>] =
      file.kind === 'hints' ? ['hints', 'hint', file.hints] : ['steps', 'step', file.steps];
    const seen = new Set<string>();
    items.forEach((current, index) => {
      if (seen.has(current.id)) {
        context.addIssue({
          code: 'custom',
          path: [key, index, 'id'],
          message: `Duplicate ${label} ID "${current.id}"`,
        });
      }
      seen.add(current.id);
    });
  });

export type TourFile = z.output<typeof tourSchema>;
export type Tour = Exclude<TourFile, { kind: 'hints' }>;
export type HintsFile = Extract<TourFile, { kind: 'hints' }>;
export type Hint = HintsFile['hints'][number];
export type ContentTypeTour = Extract<Tour, { kind: 'contentType' }>;
export type ScenarioTour = Extract<Tour, { kind: 'scenario' }>;
export type TourStep = ContentTypeTour['steps'][number];
export type ScenarioStep = ScenarioTour['steps'][number];
export type StepLocation = ScenarioStep['location'];

/** Content types a file points to: its own, or those of the locations of a scenario. */
export const contentTypesOf = (file: TourFile): string[] =>
  file.kind === 'scenario'
    ? [...new Set(file.steps.map((current) => current.location.contentType))]
    : [file.contentType];

/** Order in the overview and the builder; hints are not listed for editors. */
export const positionOf = (file: TourFile) => (file.kind === 'hints' ? 0 : file.position);

export type ParseResult = { success: true; tour: TourFile } | { success: false; errors: string[] };

/**
 * Rejects long lists, objects with many keys and deep nesting before Zod sees the value:
 * Zod up to 4.6.5 (Strapi before 5.64) can exhaust memory on large invalid lists.
 */
export const findStructureProblem = (value: unknown, depth = 0): string | undefined => {
  if (depth > LIMITS.depth) {
    return `The file is nested deeper than ${LIMITS.depth} levels`;
  }
  if (value === null || typeof value !== 'object') {
    return undefined;
  }
  const children = Array.isArray(value) ? value : Object.values(value);
  if (children.length > LIMITS.listItems) {
    return `A list or object has more than ${LIMITS.listItems} entries`;
  }
  for (const child of children) {
    const problem = findStructureProblem(child, depth + 1);
    if (problem) {
      return problem;
    }
  }
  return undefined;
};

const MAX_REPORTED_ISSUES = 20;

export const parseTour = (value: unknown): ParseResult => {
  const structureProblem = findStructureProblem(value);
  if (structureProblem) {
    return { success: false, errors: [structureProblem] };
  }
  const result = tourSchema.safeParse(value);
  if (result.success) {
    return { success: true, tour: result.data };
  }
  return {
    success: false,
    errors: result.error.issues.slice(0, MAX_REPORTED_ISSUES).map((issue) => {
      const path = issue.path.map(String).join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    }),
  };
};
