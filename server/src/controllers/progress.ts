import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import type { Context } from 'koa';

import { parseProgressInput, parseTourId } from '../progress/input';
import { getProgressService } from '../services/progress';
import { getToursService, type PermissionChecker } from '../services/tours';

/** The user always comes from the session, never from the request. */
const userIdOf = (ctx: Context) => (ctx.state.user as { id: number }).id;

const progress = ({ strapi }: { strapi: Core.Strapi }) => ({
  async list(ctx: Context) {
    ctx.body = { data: await getProgressService(strapi).listForUser(userIdOf(ctx)) };
  },

  async save(ctx: Context) {
    const tour = parseTourId(ctx.params.tour);
    const input = parseProgressInput(ctx.request.body);
    const visible = await getToursService(strapi).listForUser(
      ctx.state.userAbility as PermissionChecker
    );
    if (!visible.some((candidate) => candidate.id === tour)) {
      throw new errors.NotFoundError('Tour not found');
    }
    await getProgressService(strapi).save(userIdOf(ctx), tour, input);
    ctx.status = 204;
  },

  async reset(ctx: Context) {
    await getProgressService(strapi).reset(userIdOf(ctx), parseTourId(ctx.params.tour));
    ctx.status = 204;
  },
});

export default progress;
