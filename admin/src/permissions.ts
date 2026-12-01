import { PLUGIN_ID } from './pluginId';

const action = (name: string) => ({ action: `plugin::${PLUGIN_ID}.${name}`, subject: null });

/** RBAC actions registered by the server in `server/src/register.ts`. */
export const PERMISSIONS = {
  readTours: [action('tours.read')],
  createTours: [action('tours.create')],
  updateTours: [action('tours.update')],
  deleteTours: [action('tours.delete')],
};
