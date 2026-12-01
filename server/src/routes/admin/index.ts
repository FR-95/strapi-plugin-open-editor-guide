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
  ],
});
