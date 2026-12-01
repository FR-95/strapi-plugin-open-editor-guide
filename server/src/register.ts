import type { Core } from '@strapi/strapi';

import { PLUGIN_ID } from './constants';

/** Registers the RBAC actions shown in Settings > Roles > Plugins > Open editor guide. */
const register = async ({ strapi }: { strapi: Core.Strapi }) => {
  const action = (uid: string, displayName: string) => ({
    section: 'plugins',
    pluginName: PLUGIN_ID,
    subCategory: 'tours',
    uid,
    displayName,
  });

  await strapi
    .service('admin::permission')
    .actionProvider.registerMany([
      action('tours.read', 'Read'),
      action('tours.create', 'Create'),
      action('tours.update', 'Update'),
      action('tours.delete', 'Delete'),
    ]);
};

export default register;
