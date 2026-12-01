import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Core, UID } from '@strapi/strapi';

import { PLUGIN_ID } from '../constants';
import type { Tour } from '../tours/format';
import { readTourFiles, type TourCollection } from '../tours/read';
import { findReferenceProblems, type SchemaLookup } from '../tours/references';

/** Relative to the app's `src` folder (ADR 0006). */
export const TOURS_FOLDER = join(PLUGIN_ID, 'tours');

export const CONTENT_MANAGER_READ = 'plugin::content-manager.explorer.read';
export const CONTENT_MANAGER_CREATE = 'plugin::content-manager.explorer.create';

export interface PermissionChecker {
  can(action: string, subject?: string): boolean;
}

export type VisibleTour = Tour & {
  contentTypeInfo: {
    kind: 'collectionType' | 'singleType';
    displayName: string;
    canCreate: boolean;
  };
};

const tours = ({ strapi }: { strapi: Core.Strapi }) => {
  let cached: Promise<TourCollection> | undefined;

  const isDevelopment = () => strapi.config.get<boolean>('autoReload', false) === true;

  const directory = () => {
    const source = join(strapi.dirs.app.src, TOURS_FOLDER);
    if (isDevelopment()) {
      return source;
    }
    const built = join(strapi.dirs.dist.src, TOURS_FOLDER);
    return existsSync(built) ? built : source;
  };

  const schema: SchemaLookup = {
    contentType: (uid) => strapi.contentTypes[uid as UID.ContentType],
    component: (uid) => strapi.components[uid as UID.Component],
  };

  const load = async (): Promise<TourCollection> => {
    const { tours: loaded, problems } = await readTourFiles(directory());
    for (const tour of loaded) {
      for (const message of findReferenceProblems(tour, schema)) {
        problems.push({ file: `${tour.id}.json`, severity: 'warning', message });
      }
    }
    return { tours: loaded, problems };
  };

  /** All valid tours and the problems found while loading them. Production reads the files once. */
  const getAll = (): Promise<TourCollection> => {
    if (isDevelopment()) {
      return load();
    }
    cached ??= load().catch((error: unknown) => {
      cached = undefined;
      throw error;
    });
    return cached;
  };

  /** Enabled tours of content types the user may read, with what the admin needs to open them. */
  const listForUser = async (ability: PermissionChecker): Promise<VisibleTour[]> => {
    const { tours: all } = await getAll();
    return all
      .filter((tour) => tour.enabled && ability.can(CONTENT_MANAGER_READ, tour.contentType))
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      .map((tour) => {
        const model = strapi.contentTypes[tour.contentType as UID.ContentType];
        return {
          ...tour,
          contentTypeInfo: {
            kind: model?.kind === 'singleType' ? 'singleType' : 'collectionType',
            displayName: model?.info?.displayName ?? tour.contentType,
            canCreate: ability.can(CONTENT_MANAGER_CREATE, tour.contentType),
          },
        };
      });
  };

  const checkReferences = (tour: Tour) => findReferenceProblems(tour, schema);

  return { isDevelopment, directory, getAll, listForUser, checkReferences };
};

export type ToursService = ReturnType<typeof tours>;

export const getToursService = (strapi: Core.Strapi) =>
  strapi.plugin(PLUGIN_ID).service('tours') as ToursService;

export default tours;
