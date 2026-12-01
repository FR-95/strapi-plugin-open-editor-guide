import type { Core } from '@strapi/strapi';

import { PLUGIN_ID } from './constants';
import { getToursService } from './services/tours';

/** Loads the tour files once and logs their problems. A broken tour must never stop Strapi. */
const bootstrap = async ({ strapi }: { strapi: Core.Strapi }) => {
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
    strapi.log.error(`[${PLUGIN_ID}] Could not read tours: ${(error as Error).message}`);
  }
};

export default bootstrap;
