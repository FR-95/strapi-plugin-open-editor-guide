import type { Core } from '@strapi/strapi';
import type { Context } from 'koa';

import { PLUGIN_ID } from '../constants';

const info = ({ strapi }: { strapi: Core.Strapi }) => ({
  get(ctx: Context) {
    ctx.body = strapi.plugin(PLUGIN_ID).service('info').getInfo();
  },
});

export default info;
