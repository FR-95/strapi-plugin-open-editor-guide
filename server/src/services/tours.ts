import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Core, UID } from '@strapi/strapi';

import { PLUGIN_ID } from '../constants';
import { contentTypesOf, type Tour } from '../tours/format';
import { readTourFiles, type TourCollection } from '../tours/read';
import { findReferenceProblems, type SchemaLookup } from '../tours/references';

/** Relative to the app's `src` folder (ADR 0006). */
export const TOURS_FOLDER = join(PLUGIN_ID, 'tours');

export const CONTENT_MANAGER_READ = 'plugin::content-manager.explorer.read';
export const CONTENT_MANAGER_CREATE = 'plugin::content-manager.explorer.create';

export interface PermissionChecker {
  can(action: string, subject?: string): boolean;
}

/** The signed-in admin user, as far as tours are concerned. */
export interface Viewer {
  ability: PermissionChecker;
  /** Codes of the user's admin roles, such as strapi-editor. */
  roles: string[];
}

export interface ContentTypeInfo {
  kind: 'collectionType' | 'singleType';
  displayName: string;
  canCreate: boolean;
}

/** A tour for the admin, with what it needs to open each content type of the tour. */
export type VisibleTour = Tour & { contentTypes: Record<string, ContentTypeInfo> };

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

  /**
   * Enabled tours for the user's roles whose content types the user may all read, with what the
   * admin needs to open them.
   */
  const listForUser = async ({ ability, roles }: Viewer): Promise<VisibleTour[]> => {
    const { tours: all } = await getAll();
    const forRoles = (tour: Tour) =>
      !tour.roles?.length || tour.roles.some((code) => roles.includes(code));
    const readable = (tour: Tour) =>
      contentTypesOf(tour).every((uid) => ability.can(CONTENT_MANAGER_READ, uid));
    const describe = (uid: string): ContentTypeInfo => {
      const model = strapi.contentTypes[uid as UID.ContentType];
      return {
        kind: model?.kind === 'singleType' ? 'singleType' : 'collectionType',
        displayName: model?.info?.displayName ?? uid,
        canCreate: ability.can(CONTENT_MANAGER_CREATE, uid),
      };
    };
    return all
      .filter((tour) => tour.enabled && forRoles(tour) && readable(tour))
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      .map((tour) => ({
        ...tour,
        contentTypes: Object.fromEntries(contentTypesOf(tour).map((uid) => [uid, describe(uid)])),
      }));
  };

  const checkReferences = (tour: Tour) => findReferenceProblems(tour, schema);

  return { isDevelopment, directory, getAll, listForUser, checkReferences };
};

export type ToursService = ReturnType<typeof tours>;

export const getToursService = (strapi: Core.Strapi) =>
  strapi.plugin(PLUGIN_ID).service('tours') as ToursService;

export default tours;
