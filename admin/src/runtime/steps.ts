import { localize } from './text';
import type { ContentTypeTour, LayoutField, RuntimeStep } from './types';

const topLevelField = (step: RuntimeStep) =>
  step.target.type === 'field' ? step.target.field.split('.')[0] : undefined;

/**
 * Orders the steps of a tour for the current edit layout: steps before the first field step stay
 * in front, field steps follow the layout, fields without an own step get an automatic step from
 * their label and description, and the remaining steps come last. Without a layout the order of
 * the tour file is kept.
 */
export const buildSteps = (
  tour: ContentTypeTour,
  layout: LayoutField[] | undefined,
  locale: string
): RuntimeStep[] => {
  const fields = new Map(layout?.map((field) => [field.name, field]));
  const own: RuntimeStep[] = tour.steps.map((step) => ({
    id: step.id,
    target: step.target,
    title: localize(step.title, locale) ?? '',
    body: localize(step.body, locale),
    placement: step.placement,
    field: step.target.type === 'field' ? fields.get(step.target.field) : undefined,
  }));
  if (!layout) {
    return own;
  }

  const firstField = own.findIndex((step) => step.target.type === 'field');
  const intro = firstField === -1 ? own : own.slice(0, firstField);
  const outro =
    firstField === -1 ? [] : own.slice(firstField).filter((step) => !topLevelField(step));
  const fieldSteps = own.filter((step) => topLevelField(step));
  const ignored = new Set(tour.ignoredFields);

  const ordered: RuntimeStep[] = [];
  for (const field of layout) {
    const matching = fieldSteps.filter((step) => topLevelField(step) === field.name);
    if (matching.length > 0) {
      ordered.push(...matching);
    } else if (tour.autoFields && !ignored.has(field.name)) {
      ordered.push({
        id: `auto-${field.name}`,
        target: { type: 'field', field: field.name },
        title: field.label || field.name,
        body: field.hint || undefined,
        plainBody: true,
        field,
      });
    }
  }
  const notInLayout = fieldSteps.filter((step) => !ordered.includes(step));

  return [...intro, ...ordered, ...notInLayout, ...outro];
};
