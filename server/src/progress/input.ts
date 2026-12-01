import { errors, z } from '@strapi/utils';

import { idSchema, LIMITS } from '../tours/format';

export const PROGRESS_STATUSES = ['started', 'completed', 'dismissed'] as const;

export const progressInputSchema = z.strictObject({
  tourVersion: z.number().int().min(1).max(1_000_000),
  status: z.enum(PROGRESS_STATUSES),
  step: idSchema.nullable().optional(),
  /** Hints the user dismissed, for a hints file (ADR 0010). */
  dismissed: z.array(idSchema).max(LIMITS.steps).optional(),
});

export type ProgressInput = z.output<typeof progressInputSchema>;

const issuesOf = (error: z.ZodError) =>
  error.issues.map((issue) => ({ path: issue.path.map(String), message: issue.message }));

export const parseProgressInput = (body: unknown): ProgressInput => {
  const result = progressInputSchema.safeParse(body);
  if (!result.success) {
    throw new errors.ValidationError('Invalid progress', { errors: issuesOf(result.error) });
  }
  return result.data;
};

export const parseTourId = (value: unknown): string => {
  const result = idSchema.safeParse(value);
  if (!result.success) {
    throw new errors.ValidationError('Invalid tour ID', { errors: issuesOf(result.error) });
  }
  return result.data;
};
