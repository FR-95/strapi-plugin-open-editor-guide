/** Admin-only routes, served under /<plugin-id>/… and never exposed through the Content API. */
export default () => ({
  type: 'admin',
  routes: [
    {
      method: 'GET',
      path: '/info',
      handler: 'info.get',
      config: {
        policies: ['admin::isAuthenticatedAdmin'],
      },
    },
    {
      method: 'GET',
      path: '/tours',
      handler: 'tours.list',
      config: {
        policies: ['admin::isAuthenticatedAdmin'],
      },
    },
    {
      method: 'GET',
      path: '/progress',
      handler: 'progress.list',
      config: {
        policies: ['admin::isAuthenticatedAdmin'],
      },
    },
    {
      method: 'PUT',
      path: '/progress/:tour',
      handler: 'progress.save',
      config: {
        policies: ['admin::isAuthenticatedAdmin'],
      },
    },
    {
      method: 'DELETE',
      path: '/progress/:tour',
      handler: 'progress.reset',
      config: {
        policies: ['admin::isAuthenticatedAdmin'],
      },
    },
  ],
});
