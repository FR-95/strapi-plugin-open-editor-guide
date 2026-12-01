import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';

import { getToursService } from '../services/tours';
import { viewerOf } from './viewer';

const tours = ({ strapi }: { strapi: Core.Strapi }) => ({
  /** Tours for the signed-in admin user: their roles and the content types they may read. */
  async list(ctx: Context) {
    const visible = await getToursService(strapi).listForUser(viewerOf(ctx));
    ctx.body = { data: visible.map(({ $schema: _schema, ...tour }) => tour) };
  },
});

export default tours;
