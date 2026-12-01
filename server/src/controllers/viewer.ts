import type { Context } from 'koa';

import type { PermissionChecker, Viewer } from '../services/tours';

/** The signed-in admin user of a request; set by Strapi's admin authentication. */
export const viewerOf = (ctx: Context): Viewer => ({
  ability: ctx.state.userAbility as PermissionChecker,
  roles: ((ctx.state.user?.roles ?? []) as Array<{ code: string }>).map((role) => role.code),
});
