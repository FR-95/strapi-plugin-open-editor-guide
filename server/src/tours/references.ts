import type { Tour } from './format';

interface Attribute {
  type: string;
  component?: string;
}

interface Model {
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

/** Finds fields of a tour that the current schema does not have. The tour stays usable. */
export const findReferenceProblems = (tour: Tour, schema: SchemaLookup): string[] => {
  const model = schema.contentType(tour.contentType);
  if (!model) {
    return [`Content type "${tour.contentType}" does not exist`];
  }

  const problems: string[] = [];
  const check = (path: string, where: string) => {
    const problem = resolve(model, path.split('.'), schema, '');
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
