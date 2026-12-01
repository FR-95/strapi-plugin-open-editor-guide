import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';

import { getToursService, type PermissionChecker } from '../services/tours';

const tours = ({ strapi }: { strapi: Core.Strapi }) => ({
  /** Tours for the signed-in admin user, limited to the content types they may read. */
  async list(ctx: Context) {
    const ability = ctx.state.userAbility as PermissionChecker;
    const visible = await getToursService(strapi).listForUser(ability);
    ctx.body = { data: visible.map(({ $schema: _schema, ...tour }) => tour) };
  },
});

export default tours;
