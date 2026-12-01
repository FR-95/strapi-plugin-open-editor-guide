import type {
  ContentTypeInfo,
  LayoutField,
  LocalizedText,
  ScenarioStep,
  StepLocation,
  Tour,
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

/** A new step with a free ID; steps of a use case tour also get a location. */
export const emptyStep = (steps: TourStep[], location?: StepLocation): TourStep | ScenarioStep => {
  const ids = new Set(steps.map((step) => step.id));
  let number = steps.length + 1;
  while (ids.has(`step-${number}`)) {
    number += 1;
  }
  const step: TourStep = { id: `step-${number}`, target: { type: 'none' }, title: {}, body: {} };
  return location ? { ...step, location } : step;
};

const plainStep = ({ id, target, title, body, placement }: TourStep): TourStep => ({
  id,
  target,
  title,
  body,
  ...(placement ? { placement } : {}),
});

/**
 * Turns a draft into the other kind, keeping texts and steps: a use case tour starts with all
 * steps in the edit view of the former content type, a content type tour takes the content type
 * of the first step.
 */
export const changeKind = (
  draft: TourDraft,
  kind: TourDraft['kind'],
  fallbackContentType: string
): TourDraft => {
  if (draft.kind === kind) {
    return draft;
  }
  const {
    formatVersion,
    $schema,
    id,
    version,
    title,
    summary,
    category,
    position,
    enabled,
    roles,
  } = draft;
  const common = {
    formatVersion,
    $schema,
    id,
    version,
    title,
    summary,
    category,
    position,
    enabled,
    roles,
  };
  if (draft.kind === 'contentType') {
    const location: StepLocation = {
      view: 'edit',
      contentType: draft.contentType || fallbackContentType,
    };
    return {
      ...common,
      kind: 'scenario',
      steps: draft.steps.map((step) => ({ ...plainStep(step), location })),
    };
  }
  return {
    ...common,
    kind: 'contentType',
    contentType: draft.steps[0]?.location.contentType ?? fallbackContentType,
    autoStart: false,
    autoFields: true,
    ignoredFields: [],
    steps: draft.steps.map(plainStep),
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
  const texts = [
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
  const listing = {
    title: cleanText(draft.title) ?? {},
    summary: cleanText(draft.summary),
    category: cleanText(draft.category),
    position: draft.position,
    enabled: draft.enabled,
  };
  const roles = draft.roles?.length ? { roles: draft.roles } : {};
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
export const toPreviewTour = (draft: TourDraft, schema: BuilderSchema): Tour => {
  const {
    $schema: _schema,
    formatVersion: _formatVersion,
    ...tour
  } = JSON.parse(JSON.stringify(toPayload(draft))) as TourDraft;
  const uids =
    tour.kind === 'contentType'
      ? [tour.contentType]
      : [...new Set(tour.steps.map((step) => step.location.contentType))];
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
