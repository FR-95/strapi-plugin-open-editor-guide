import type { Tour } from './format';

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

/** Finds content types and fields of a tour that the current schema does not have. The tour stays usable. */
export const findReferenceProblems = (tour: Tour, schema: SchemaLookup): string[] => {
  const problems: string[] = [];

  if (tour.kind === 'scenario') {
    for (const step of tour.steps) {
      const where = `Step "${step.id}"`;
      const { contentType, view } = step.location;
      const model = schema.contentType(contentType);
      if (!model) {
        problems.push(`${where}: Content type "${contentType}" does not exist`);
        continue;
      }
      if (view === 'list' && model.kind === 'singleType') {
        problems.push(`${where}: "${contentType}" is a single type and has no list view`);
      }
      const problem =
        step.target.type === 'field' && fieldProblem(model, step.target.field, schema);
      if (problem) {
        problems.push(`${where}: ${problem}`);
      }
    }
    return problems;
  }

  const model = schema.contentType(tour.contentType);
  if (!model) {
    return [`Content type "${tour.contentType}" does not exist`];
  }
  const check = (path: string, where: string) => {
    const problem = fieldProblem(model, path, schema);
    if (problem) {
      problems.push(`${where}: ${problem}`);
    }
  };
  for (const step of tour.steps) {
    if (step.target.type === 'field') {
      check(step.target.field, `Step "${step.id}"`);
    }
  }
  for (const field of tour.ignoredFields) {
    check(field, 'ignoredFields');
  }
  return problems;
};
