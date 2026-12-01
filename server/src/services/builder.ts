import { existsSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';

import pkg from '../../../package.json';
import { PLUGIN_ID } from '../constants';
import { LIMITS, parseTour, positionOf, type TourFile } from '../tours/format';
import { JSON_SCHEMA_FILE } from '../tours/json-schema';
import { deleteTourFile, tourFileExists, writeTourFile } from '../tours/write';
import { getToursService } from './tours';

/** Shown to integrators; the folder is fixed (ADR 0006). */
export const TOURS_SOURCE_FOLDER = posix.join('src', PLUGIN_ID, 'tours');

const SYSTEM_ATTRIBUTES = new Set([
  'id',
  'documentId',
  'createdAt',
  'updatedAt',
  'publishedAt',
  'createdBy',
  'updatedBy',
  'locale',
  'localizations',
]);

export interface SchemaAttribute {
  name: string;
  type: string;
  component?: string;
  components?: string[];
}

interface ModelLike {
  uid: string;
  kind?: string;
  info?: { displayName?: string };
  pluginOptions?: Record<string, unknown>;
  attributes: Record<string, { type: string; component?: string; components?: string[] }>;
}

const attributesOf = (model: ModelLike): SchemaAttribute[] =>
  Object.entries(model.attributes)
    .filter(([name]) => !SYSTEM_ATTRIBUTES.has(name))
    .map(([name, { type, component, components }]) => ({
      name,
      type,
      ...(component ? { component } : {}),
      ...(components ? { components } : {}),
    }));

const isShownInContentManager = (model: ModelLike) =>
  /^(?:api|plugin)::/.test(model.uid) &&
  (model.pluginOptions?.['content-manager'] as { visible?: boolean } | undefined)?.visible !==
    false;

export interface SaveResult {
  tour: TourFile;
  warnings: string[];
}

const builder = ({ strapi }: { strapi: Core.Strapi }) => {
  const tours = () => getToursService(strapi);

  const assertEditable = () => {
    if (!tours().isDevelopment()) {
      throw new errors.ForbiddenError('Tours can only be changed in development mode');
    }
  };

  const parse = (body: unknown) => {
    const result = parseTour(body);
    if (!result.success) {
      throw new errors.ValidationError('Invalid tour', { errors: result.errors });
    }
    if (JSON.stringify(result.tour, null, 2).length > LIMITS.fileBytes) {
      throw new errors.ValidationError(`The tour is larger than ${LIMITS.fileBytes / 1024} KB`);
    }
    return result.tour;
  };

  /** Relative path from the tour folder to tour.schema.json, found like Node finds packages. */
  const schemaReference = () => {
    for (let directory = strapi.dirs.app.root; ; directory = dirname(directory)) {
      const candidate = join(directory, 'node_modules', pkg.name, JSON_SCHEMA_FILE);
      if (existsSync(candidate)) {
        return relative(tours().directory(), candidate).split(sep).join('/');
      }
      if (dirname(directory) === directory) {
        return undefined;
      }
    }
  };

  const saved = (tour: TourFile): SaveResult => ({ tour, warnings: tours().checkReferences(tour) });

  /** All tours, including disabled ones, with the problems of the tour files. */
  const overview = async () => {
    const { tours: all, problems } = await tours().getAll();
    return {
      editable: tours().isDevelopment(),
      folder: TOURS_SOURCE_FOLDER,
      tours: [...all].sort((a, b) => positionOf(a) - positionOf(b) || a.id.localeCompare(b.id)),
      problems,
    };
  };

  /** Content types and components that tours can point to, and the roles they can target. */
  const schema = async () => ({
    contentTypes: (Object.values(strapi.contentTypes) as ModelLike[])
      .filter(isShownInContentManager)
      .map((model) => ({
        uid: model.uid,
        kind: model.kind === 'singleType' ? 'singleType' : 'collectionType',
        displayName: model.info?.displayName ?? model.uid,
        attributes: attributesOf(model),
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    components: Object.fromEntries(
      (Object.values(strapi.components) as ModelLike[]).map((component) => [
        component.uid,
        {
          uid: component.uid,
          displayName: component.info?.displayName ?? component.uid,
          attributes: attributesOf(component),
        },
      ])
    ),
    roles: (
      (await strapi.db
        .query('admin::role')
        .findMany({ select: ['code', 'name'], orderBy: { name: 'asc' } })) as Array<{
        code: string;
        name: string;
      }>
    ).map(({ code, name }) => ({ code, name })),
  });

  const create = async (body: unknown): Promise<SaveResult> => {
    assertEditable();
    const parsed = parse(body);
    if (await tourFileExists(tours().directory(), parsed.id)) {
      throw new errors.ApplicationError(`A tour with the ID "${parsed.id}" exists already`);
    }
    const reference = parsed.$schema ? undefined : schemaReference();
    const tour = reference ? { $schema: reference, ...parsed } : parsed;
    await writeTourFile(tours().directory(), tour);
    return saved(tour);
  };

  const update = async (id: string, body: unknown): Promise<SaveResult> => {
    assertEditable();
    const tour = parse(body);
    if (tour.id !== id) {
      throw new errors.ValidationError('The ID of a tour is its file name and cannot change');
    }
    if (!(await tourFileExists(tours().directory(), id))) {
      throw new errors.NotFoundError('Tour not found');
    }
    await writeTourFile(tours().directory(), tour);
    return saved(tour);
  };

  const remove = async (id: string) => {
    assertEditable();
    if (!(await tourFileExists(tours().directory(), id))) {
      throw new errors.NotFoundError('Tour not found');
    }
    await deleteTourFile(tours().directory(), id);
  };

  return { overview, schema, create, update, remove };
};

export type BuilderService = ReturnType<typeof builder>;

export const getBuilderService = (strapi: Core.Strapi) =>
  strapi.plugin(PLUGIN_ID).service('builder') as BuilderService;

export default builder;
