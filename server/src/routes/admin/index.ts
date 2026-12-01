import { PLUGIN_ID } from '../../constants';

const signedIn = { policies: ['admin::isAuthenticatedAdmin'] };

/** Builder routes need the plugin action in addition to a signed-in admin user. */
const permitted = (action: 'read' | 'create' | 'update' | 'delete') => ({
  policies: [
    'admin::isAuthenticatedAdmin',
    {
      name: 'admin::hasPermissions',
      config: { actions: [`plugin::${PLUGIN_ID}.tours.${action}`] },
    },
  ],
});

/** Admin-only routes, served under /<plugin-id>/… and never exposed through the Content API. */
export default () => ({
  type: 'admin',
  routes: [
    { method: 'GET', path: '/info', handler: 'info.get', config: signedIn },
    { method: 'GET', path: '/tours', handler: 'tours.list', config: signedIn },
    { method: 'GET', path: '/progress', handler: 'progress.list', config: signedIn },
    { method: 'PUT', path: '/progress/:tour', handler: 'progress.save', config: signedIn },
    { method: 'DELETE', path: '/progress/:tour', handler: 'progress.reset', config: signedIn },
    {
      method: 'GET',
      path: '/builder/tours',
      handler: 'builder.overview',
      config: permitted('read'),
    },
    {
      method: 'GET',
      path: '/builder/schema',
      handler: 'builder.schema',
      config: permitted('read'),
    },
    {
      method: 'POST',
      path: '/builder/tours',
      handler: 'builder.create',
      config: permitted('create'),
    },
    {
      method: 'PUT',
      path: '/builder/tours/:id',
      handler: 'builder.update',
      config: permitted('update'),
    },
    {
      method: 'DELETE',
      path: '/builder/tours/:id',
      handler: 'builder.remove',
      config: permitted('delete'),
    },
  ],
});
