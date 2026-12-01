import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

import { isMissing } from '../tours/read';
import type { SchemaLookup } from '../tours/references';

export interface Attribute {
  type: string;
  component?: string;
  components?: string[];
  target?: string;
  relation?: string;
  multiple?: boolean;
  repeatable?: boolean;
}

export interface Model {
  kind?: string;
  attributes: Record<string, Attribute>;
}

/** Content types and components as the schema files of a project define them. */
export interface ProjectSchema {
  contentTypes: Record<string, Model>;
  components: Record<string, Model>;
  /** Content types defined in code (`schema.js` or `schema.ts`), which only Strapi can read. */
  unreadable: string[];
  problems: Array<{ file: string; message: string }>;
}

/** Files of a project, from the working tree or from a Git revision. */
export interface FileSource {
  /** Paths of all files below the folders, relative to the project, with forward slashes. */
  list(folders: string[]): Promise<string[]>;
  read(path: string): Promise<string>;
}

export const SCHEMA_FOLDERS = ['src/api', 'src/components', 'src/extensions'];

// Strapi builds UIDs from folder names: api::<api>.<name>, plugin::<plugin>.<name>, <category>.<name>.
const CONTENT_TYPE =
  /^src\/(api|extensions)\/([^/]+)\/content-types\/([^/]+)\/schema\.(json|js|ts)$/;
const COMPONENT = /^src\/components\/([^/]+)\/([^/]+)\.json$/;

/** Strapi turns API and content type folder names into kebab case. */
const KEBAB_CASE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const kebabCase = (name: string) =>
  KEBAB_CASE.test(name)
    ? name
    : name
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const modelOf = (value: unknown): Model | undefined => {
  if (!isRecord(value) || !isRecord(value.attributes)) {
    return undefined;
  }
  const attributes: Record<string, Attribute> = {};
  for (const [name, attribute] of Object.entries(value.attributes)) {
    if (isRecord(attribute) && typeof attribute.type === 'string') {
      attributes[name] = attribute as unknown as Attribute;
    }
  }
  return { kind: typeof value.kind === 'string' ? value.kind : undefined, attributes };
};

export const readProjectSchema = async (source: FileSource): Promise<ProjectSchema> => {
  const schema: ProjectSchema = { contentTypes: {}, components: {}, unreadable: [], problems: [] };
  const inCode = new Set<string>();

  for (const file of (await source.list(SCHEMA_FOLDERS)).sort()) {
    const contentType = CONTENT_TYPE.exec(file);
    const component = COMPONENT.exec(file);
    let uid: string;
    if (contentType) {
      const [, folder, owner, name, extension] = contentType;
      uid =
        folder === 'api'
          ? `api::${kebabCase(owner)}.${kebabCase(name)}`
          : `plugin::${owner}.${name}`;
      if (extension !== 'json') {
        inCode.add(uid);
        continue;
      }
    } else if (component) {
      uid = `${component[1]}.${component[2]}`;
    } else {
      continue;
    }

    let model: Model | undefined;
    try {
      model = modelOf(JSON.parse(await source.read(file)));
    } catch (error) {
      schema.problems.push({ file, message: `Invalid JSON: ${(error as Error).message}` });
      continue;
    }
    if (!model) {
      schema.problems.push({ file, message: 'The schema has no attributes' });
      continue;
    }
    (contentType ? schema.contentTypes : schema.components)[uid] = model;
  }

  schema.unreadable = [...inCode].filter((uid) => !(uid in schema.contentTypes));
  return schema;
};

export const lookupOf = (schema: ProjectSchema): SchemaLookup => ({
  contentType: (uid) => schema.contentTypes[uid],
  component: (uid) => schema.components[uid],
});

/**
 * Content types of the project can be checked. Those of plugins exist outside the project unless
 * an extension redefines them, and code-defined schemas only exist once Strapi runs.
 */
export const isCheckable = (schema: ProjectSchema, uid: string) =>
  uid in schema.contentTypes || (uid.startsWith('api::') && !schema.unreadable.includes(uid));

/** The files of a project folder on disk. */
export const directorySource = (root: string): FileSource => ({
  async list(folders) {
    const files: string[] = [];
    for (const folder of folders) {
      try {
        const entries = await readdir(join(root, folder), { recursive: true, withFileTypes: true });
        for (const entry of entries) {
          if (entry.isFile()) {
            files.push(relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'));
          }
        }
      } catch (error) {
        if (!isMissing(error)) {
          throw error;
        }
      }
    }
    return files;
  },
  read: (path) => readFile(join(root, path), 'utf8'),
});
