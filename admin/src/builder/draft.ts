import type {
  ContentTypeInfo,
  Hint,
  HintTarget,
  LayoutField,
  LocalizedText,
  ScenarioStep,
  StepLocation,
  TourFile,
  TourStep,
} from '../runtime/types';
import type { BuilderSchema, ContentTypeDraft, SchemaAttribute, TourDraft } from './types';

/** Languages offered in the builder in addition to those a tour already has. */
export const DEFAULT_LANGUAGES = ['en', 'de'];

export const emptyTour = (contentType = ''): ContentTypeDraft => ({
  formatVersion: 1,
  id: '',
  version: 1,
  kind: 'contentType',
  contentType,
  title: {},
  position: 0,
  enabled: true,
  autoStart: false,
  autoFields: true,
  ignoredFields: [],
  steps: [],
});

const freeId = (items: Array<{ id: string }>, prefix: string) => {
  const ids = new Set(items.map((item) => item.id));
  let number = items.length + 1;
  while (ids.has(`${prefix}-${number}`)) {
    number += 1;
  }
  return `${prefix}-${number}`;
};

/** A new step with a free ID; steps of a use case tour also get a location. */
export const emptyStep = (steps: TourStep[], location?: StepLocation): TourStep | ScenarioStep => {
  const step: TourStep = {
    id: freeId(steps, 'step'),
    target: { type: 'none' },
    title: {},
    body: {},
  };
  return location ? { ...step, location } : step;
};

/** A new hint with a free ID at a field; a hint always needs an element. */
export const emptyHint = (hints: Hint[], field: string): Hint => ({
  id: freeId(hints, 'hint'),
  target: { type: 'field', field },
  body: {},
});

/** The steps of a tour or the hints of a hints file, which the builder edits the same way. */
export type DraftItem = TourStep | ScenarioStep | Hint;
export const itemsOf = (draft: TourDraft): DraftItem[] =>
  draft.kind === 'hints' ? draft.hints : draft.steps;
export const withItems = (draft: TourDraft, items: DraftItem[]): TourDraft =>
  (draft.kind === 'hints' ? { ...draft, hints: items } : { ...draft, steps: items }) as TourDraft;

const plainStep = ({ id, target, title, body, placement }: TourStep): TourStep => ({
  id,
  target,
  title,
  body,
  ...(placement ? { placement } : {}),
});

/**
 * Turns a draft into another kind, keeping texts, steps and hints where the kind has them: a use
 * case tour starts with all steps in the edit view of the former content type, a content type tour
 * or a hints file takes the content type of the first step. Hints need an element, so steps
 * without one stay behind.
 */
export const changeKind = (
  draft: TourDraft,
  kind: TourDraft['kind'],
  fallbackContentType: string
): TourDraft => {
  if (draft.kind === kind) {
    return draft;
  }
  const { formatVersion, $schema, id, version, enabled, roles } = draft;
  const common = { formatVersion, $schema, id, version, enabled, roles };
  const listing =
    draft.kind === 'hints'
      ? { title: {}, position: 0 }
      : {
          title: draft.title,
          summary: draft.summary,
          category: draft.category,
          position: draft.position,
        };
  const contentType =
    draft.kind === 'scenario'
      ? (draft.steps[0]?.location.contentType ?? fallbackContentType)
      : draft.contentType || fallbackContentType;
  const steps: TourStep[] =
    draft.kind === 'hints'
      ? draft.hints.map(({ id: hintId, target, title, body, placement }) =>
          plainStep({ id: hintId, target, title: title ?? {}, body, placement })
        )
      : draft.steps.map(plainStep);

  if (kind === 'hints') {
    return {
      ...common,
      kind,
      contentType,
      hints: steps.flatMap(({ id: stepId, target, title, body, placement }) =>
        target.type === 'none'
          ? []
          : [
              {
                id: stepId,
                target: target as HintTarget,
                ...(Object.keys(title).length > 0 ? { title } : {}),
                body,
                ...(placement ? { placement } : {}),
              },
            ]
      ),
    };
  }
  if (kind === 'scenario') {
    const location: StepLocation = { view: 'edit', contentType };
    return { ...common, ...listing, kind, steps: steps.map((step) => ({ ...step, location })) };
  }
  return {
    ...common,
    ...listing,
    kind,
    contentType,
    autoStart: false,
    autoFields: true,
    ignoredFields: [],
    steps,
  };
};

/** Swaps an item with its neighbour; keeps the list when the move would leave it. */
export const moveItem = <T>(items: T[], index: number, offset: -1 | 1): T[] => {
  const target = index + offset;
  if (target < 0 || target >= items.length) {
    return items;
  }
  const moved = [...items];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
};

export const languagesOf = (tour: TourDraft): string[] => {
  const texts =
    tour.kind === 'hints'
      ? tour.hints.flatMap((hint) => [hint.title, hint.body])
      : [
          tour.title,
          tour.summary,
          tour.category,
          ...tour.steps.flatMap((step) => [step.title, step.body]),
        ];
  return [...new Set([...DEFAULT_LANGUAGES, ...texts.flatMap((text) => Object.keys(text ?? {}))])];
};

export interface FieldOption {
  value: string;
  label: string;
}

/** Attributes of a content type, with the fields of its components as paths such as seo.metaTitle. */
export const fieldOptions = (schema: BuilderSchema, contentType: string): FieldOption[] => {
  const model = schema.contentTypes.find((candidate) => candidate.uid === contentType);
  const options: FieldOption[] = [];
  const visit = (attributes: SchemaAttribute[], path: string, label: string, depth: number) => {
    for (const attribute of attributes) {
      const value = path ? `${path}.${attribute.name}` : attribute.name;
      const text = label ? `${label} › ${attribute.name}` : attribute.name;
      options.push({ value, label: text });
      const component = attribute.component ? schema.components[attribute.component] : undefined;
      if (attribute.type === 'component' && component && depth < 2) {
        visit(component.attributes, value, text, depth + 1);
      }
    }
  };
  if (model) {
    visit(model.attributes, '', '', 0);
  }
  return options;
};

const cleanText = (text: LocalizedText | undefined) => {
  const entries = Object.entries(text ?? {})
    .map(([language, value]) => [language, value.trim()] as const)
    .filter(([, value]) => value !== '');
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
};

/** The file content: trimmed texts without empty languages, optional texts left out when empty. */
export const toPayload = (draft: TourDraft) => {
  const head = {
    ...(draft.$schema ? { $schema: draft.$schema } : {}),
    formatVersion: draft.formatVersion,
    id: draft.id.trim(),
    version: draft.version,
  };
  const roles = draft.roles?.length ? { roles: draft.roles } : {};
  if (draft.kind === 'hints') {
    return {
      ...head,
      kind: draft.kind,
      contentType: draft.contentType,
      enabled: draft.enabled,
      ...roles,
      hints: draft.hints.map((hint) => {
        const title = cleanText(hint.title);
        return {
          id: hint.id.trim(),
          target: hint.target,
          ...(title ? { title } : {}),
          body: cleanText(hint.body) ?? {},
          ...(hint.placement ? { placement: hint.placement } : {}),
        };
      }),
    };
  }
  const listing = {
    title: cleanText(draft.title) ?? {},
    summary: cleanText(draft.summary),
    category: cleanText(draft.category),
    position: draft.position,
    enabled: draft.enabled,
  };
  const stepOf = (step: TourStep) => ({
    id: step.id.trim(),
    ...('location' in step ? { location: step.location } : {}),
    target: step.target,
    title: cleanText(step.title) ?? {},
    body: cleanText(step.body) ?? {},
    ...(step.placement ? { placement: step.placement } : {}),
  });
  if (draft.kind === 'scenario') {
    return { ...head, kind: draft.kind, ...listing, ...roles, steps: draft.steps.map(stepOf) };
  }
  return {
    ...head,
    kind: draft.kind,
    contentType: draft.contentType,
    ...listing,
    autoStart: draft.autoStart,
    autoFields: draft.autoFields,
    ignoredFields: draft.ignoredFields,
    ...roles,
    steps: draft.steps.map(stepOf),
  };
};

/** The draft as the runtime runs it, unsaved; use case tours also need their content types. */
export const toPreviewTour = (draft: TourDraft, schema: BuilderSchema): TourFile => {
  const {
    $schema: _schema,
    formatVersion: _formatVersion,
    ...tour
  } = JSON.parse(JSON.stringify(toPayload(draft))) as TourDraft;
  const uids =
    tour.kind === 'scenario'
      ? [...new Set(tour.steps.map((step) => step.location.contentType))]
      : [tour.contentType];
  const contentTypes: Record<string, ContentTypeInfo> = {};
  for (const uid of uids) {
    const model = schema.contentTypes.find((candidate) => candidate.uid === uid);
    if (model) {
      contentTypes[uid] = { kind: model.kind, displayName: model.displayName, canCreate: true };
    }
  }
  return { ...tour, contentTypes };
};

const stepIdFor = (field: string, taken: Set<string>) => {
  const base = `field-${field
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')}`;
  let id = base;
  for (let number = 2; taken.has(id); number += 1) {
    id = `${base}-${number}`;
  }
  taken.add(id);
  return id;
};

/**
 * One step per layout field that has no step of its own and is not ignored, titled with the
 * field label and explained with its Content Manager description, in one language.
 */
export const stepsFromLayout = (
  steps: TourStep[],
  layout: LayoutField[],
  language: string,
  ignoredFields: string[]
): TourStep[] => {
  const covered = new Set(
    steps.flatMap((step) => (step.target.type === 'field' ? [step.target.field.split('.')[0]] : []))
  );
  const taken = new Set(steps.map((step) => step.id));
  return layout
    .filter((field) => !covered.has(field.name) && !ignoredFields.includes(field.name))
    .map((field) => ({
      id: stepIdFor(field.name, taken),
      target: { type: 'field', field: field.name },
      title: { [language]: field.label || field.name },
      body: field.hint ? { [language]: field.hint } : {},
    }));
};
