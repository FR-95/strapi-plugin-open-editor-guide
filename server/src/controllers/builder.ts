import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';

import { parseTourId } from '../progress/input';
import { getBuilderService } from '../services/builder';

const builder = ({ strapi }: { strapi: Core.Strapi }) => ({
  async overview(ctx: Context) {
    ctx.body = { data: await getBuilderService(strapi).overview() };
  },

  async schema(ctx: Context) {
    ctx.body = { data: await getBuilderService(strapi).schema() };
  },

  async create(ctx: Context) {
    const { tour, warnings } = await getBuilderService(strapi).create(ctx.request.body);
    ctx.status = 201;
    ctx.body = { data: tour, meta: { warnings } };
  },

  async update(ctx: Context) {
    const { tour, warnings } = await getBuilderService(strapi).update(
      parseTourId(ctx.params.id),
      ctx.request.body
    );
    ctx.body = { data: tour, meta: { warnings } };
  },

  async remove(ctx: Context) {
    await getBuilderService(strapi).remove(parseTourId(ctx.params.id));
    ctx.status = 204;
  },
});

export default builder;
