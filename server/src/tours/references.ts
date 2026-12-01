import type { TourFile } from './format';

interface Attribute {
  type: string;
  component?: string;
}

interface Model {
  kind?: string;
  attributes: Record<string, Attribute>;
}

export interface SchemaLookup {
  contentType(uid: string): Model | undefined;
  component(uid: string): Model | undefined;
}

const resolve = (
  model: Model,
  [name, ...rest]: string[],
  schema: SchemaLookup,
  parent: string
): string | undefined => {
  const path = parent ? `${parent}.${name}` : name;
  const attribute = model.attributes[name];
  if (!attribute) {
    return `Field "${path}" does not exist`;
  }
  if (rest.length === 0) {
    return undefined;
  }
  if (attribute.type === 'component' && attribute.component) {
    const component = schema.component(attribute.component);
    return component
      ? resolve(component, rest, schema, path)
      : `Component "${attribute.component}" of "${path}" does not exist`;
  }
  if (attribute.type === 'dynamiczone') {
    return `"${path}" is a dynamic zone; a step can point to the zone, not to fields inside it`;
  }
  return `"${path}" has no nested fields`;
};

const fieldProblem = (model: Model, path: string, schema: SchemaLookup) =>
  resolve(model, path.split('.'), schema, '');

/** A field that a tour names, with the content type it belongs to. */
export interface FieldReference {
  /** Where the tour names it: `Step "title"` or `ignoredFields`. */
  where: string;
  contentType: string;
  path: string;
}

/** A problem of a tour; field problems carry the reference, so a caller can suggest a fix. */
export interface ReferenceIssue {
  where?: string;
  message: string;
  field?: FieldReference;
}

export interface ReferenceOptions {
  /** Content types that cannot be checked, such as those of plugins outside the project. */
  skip?: (contentType: string) => boolean;
}

export const describeIssue = ({ where, message }: ReferenceIssue) =>
  where ? `${where}: ${message}` : message;

export const findReferenceIssues = (
  tour: TourFile,
  schema: SchemaLookup,
  { skip = () => false }: ReferenceOptions = {}
): ReferenceIssue[] => {
  const issues: ReferenceIssue[] = [];
  const checkField = (model: Model, field: FieldReference) => {
    const message = fieldProblem(model, field.path, schema);
    if (message) {
      issues.push({ where: field.where, message, field });
    }
  };

  if (tour.kind === 'scenario') {
    for (const step of tour.steps) {
      const where = `Step "${step.id}"`;
      const { contentType, view } = step.location;
      if (skip(contentType)) {
        continue;
      }
      const model = schema.contentType(contentType);
      if (!model) {
        issues.push({ where, message: `Content type "${contentType}" does not exist` });
        continue;
      }
      if (view === 'list' && model.kind === 'singleType') {
        issues.push({ where, message: `"${contentType}" is a single type and has no list view` });
      }
      if (step.target.type === 'field') {
        checkField(model, { where, contentType, path: step.target.field });
      }
    }
    return issues;
  }

  const { contentType } = tour;
  if (skip(contentType)) {
    return issues;
  }
  const model = schema.contentType(contentType);
  if (!model) {
    return [{ message: `Content type "${contentType}" does not exist` }];
  }
  if (tour.kind === 'hints') {
    for (const hint of tour.hints) {
      if (hint.target.type === 'field') {
        checkField(model, { where: `Hint "${hint.id}"`, contentType, path: hint.target.field });
      }
    }
    return issues;
  }
  for (const step of tour.steps) {
    if (step.target.type === 'field') {
      checkField(model, { where: `Step "${step.id}"`, contentType, path: step.target.field });
    }
  }
  for (const path of tour.ignoredFields) {
    checkField(model, { where: 'ignoredFields', contentType, path });
  }
  return issues;
};

/** Finds content types and fields of a tour that the current schema does not have. The tour stays usable. */
export const findReferenceProblems = (tour: TourFile, schema: SchemaLookup): string[] =>
  findReferenceIssues(tour, schema).map(describeIssue);
