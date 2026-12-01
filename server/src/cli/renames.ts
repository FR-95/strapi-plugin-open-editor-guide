import type { SchemaLookup } from '../tours/references';
import type { Attribute, Model, ProjectSchema } from './schema-files';

/** For each content type or component UID: the old field name and the new ones it may have now. */
export type Renames = Map<string, Map<string, string[]>>;

const sameSet = (a: string[] = [], b: string[] = []) =>
  a.length === b.length && [...a].sort().join('\n') === [...b].sort().join('\n');

/** Two attributes can be one field under two names if they hold the same kind of value. */
const sameKind = (a: Attribute, b: Attribute) => {
  if (a.type !== b.type) {
    return false;
  }
  switch (a.type) {
    case 'relation':
      return a.target === b.target && a.relation === b.relation;
    case 'component':
      return a.component === b.component && Boolean(a.repeatable) === Boolean(b.repeatable);
    case 'dynamiczone':
      return sameSet(a.components, b.components);
    case 'media':
      return Boolean(a.multiple) === Boolean(b.multiple);
    default:
      return true;
  }
};

const renamesOf = (before: Model, after: Model) => {
  const removed = Object.keys(before.attributes).filter((name) => !(name in after.attributes));
  const added = Object.keys(after.attributes).filter((name) => !(name in before.attributes));
  const candidates = new Map<string, string[]>();
  for (const name of removed) {
    const matches = added.filter((other) =>
      sameKind(before.attributes[name], after.attributes[other])
    );
    if (matches.length > 0) {
      candidates.set(name, matches);
    }
  }
  return candidates;
};

/** Removed fields with the added fields of the same kind, per content type and component. */
export const findRenames = (before: ProjectSchema, after: ProjectSchema): Renames => {
  const renames: Renames = new Map();
  for (const models of ['contentTypes', 'components'] as const) {
    for (const [uid, model] of Object.entries(after[models])) {
      const previous = before[models][uid];
      const candidates = previous ? renamesOf(previous, model) : new Map<string, string[]>();
      if (candidates.size > 0) {
        renames.set(uid, candidates);
      }
    }
  }
  return renames;
};

export type PathSuggestion =
  | { kind: 'renamed'; path: string }
  | { kind: 'ambiguous'; paths: string[] };

/**
 * Follows a field path such as seo.metaTitle through the current schema. A segment that no longer
 * exists is replaced by its rename; it is unambiguous if the new field could only be this one.
 */
export const suggestPath = (
  contentType: string,
  path: string,
  schema: SchemaLookup,
  renames: Renames
): PathSuggestion | undefined => {
  const segments = path.split('.');
  let uid = contentType;
  let model = schema.contentType(uid);
  const resolved: string[] = [];

  for (const [index, name] of segments.entries()) {
    if (!model) {
      return undefined;
    }
    let current = name;
    if (!(name in model.attributes)) {
      const candidates = renames.get(uid);
      const options = candidates?.get(name) ?? [];
      const claimed = [...(candidates?.values() ?? [])].filter((list) =>
        list.some((option) => options.includes(option))
      );
      if (options.length === 0) {
        return undefined;
      }
      if (options.length > 1 || claimed.length > 1) {
        const rest = segments.slice(index + 1);
        return {
          kind: 'ambiguous',
          paths: options.map((option) => [...resolved, option, ...rest].join('.')),
        };
      }
      current = options[0];
    }
    resolved.push(current);
    const attribute = model.attributes[current];
    if (index < segments.length - 1) {
      if (attribute.type !== 'component' || !attribute.component) {
        return undefined;
      }
      uid = attribute.component;
      model = schema.component(uid);
    }
  }

  const renamed = resolved.join('.');
  return renamed === path ? undefined : { kind: 'renamed', path: renamed };
};
