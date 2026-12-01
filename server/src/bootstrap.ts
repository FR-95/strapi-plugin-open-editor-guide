import type { Core } from '@strapi/strapi';

import { PLUGIN_ID } from './constants';
import { getProgressService } from './services/progress';
import { getToursService } from './services/tours';

const logError = (strapi: Core.Strapi, action: string, error: unknown) =>
  strapi.log.error(`[${PLUGIN_ID}] ${action}: ${(error as Error).message}`);

/** Loads the tour files once and logs their problems. A broken tour must never stop Strapi. */
const loadTours = async (strapi: Core.Strapi) => {
  const service = getToursService(strapi);
  try {
    const { tours, problems } = await service.getAll();
    for (const problem of problems) {
      strapi.log[problem.severity === 'error' ? 'error' : 'warn'](
        `[${PLUGIN_ID}] ${problem.file}: ${problem.message}`
      );
    }
    strapi.log.debug(`[${PLUGIN_ID}] ${tours.length} tours loaded from ${service.directory()}`);
  } catch (error) {
    logError(strapi, 'Could not read tours', error);
  }
};

/** Progress belongs to an admin user and goes away with them. */
const removeProgressOfDeletedUsers = async (strapi: Core.Strapi) => {
  const service = getProgressService(strapi);
  strapi.db.lifecycles.subscribe({
    models: ['admin::user'],
    async afterDelete(event) {
      const id = (event.result as { id?: unknown } | undefined)?.id;
      if (typeof id === 'number') {
        await service.removeForUser(id);
      }
    },
  });
  try {
    await service.removeOrphans();
  } catch (error) {
    logError(strapi, 'Could not clean up progress', error);
  }
};

const bootstrap = async ({ strapi }: { strapi: Core.Strapi }) => {
  await loadTours(strapi);
  await removeProgressOfDeletedUsers(strapi);
};

export default bootstrap;
