import type { Core, UID } from '@strapi/strapi';

import { PLUGIN_ID } from '../constants';
import type { ProgressInput } from '../progress/input';

export const PROGRESS_UID = `plugin::${PLUGIN_ID}.progress` as UID.Schema;

export interface ProgressEntry {
  tour: string;
  tourVersion: number;
  status: ProgressInput['status'];
  step: string | null;
  /** Dismissed hints of a hints file; empty for tours. */
  dismissed: string[];
  updatedAt: string;
}

interface ProgressRow extends Omit<ProgressEntry, 'dismissed'> {
  id: number;
  user: number;
  dismissed: string[] | null;
}

const toEntry = ({
  tour,
  tourVersion,
  status,
  step,
  dismissed,
  updatedAt,
}: ProgressRow): ProgressEntry => ({
  tour,
  tourVersion,
  status,
  step: step ?? null,
  dismissed: Array.isArray(dismissed) ? dismissed : [],
  updatedAt,
});

// The query engine fits this plugin-internal table: no drafts, no locales, and bulk deletes.
const progress = ({ strapi }: { strapi: Core.Strapi }) => {
  const rows = () => strapi.db.query(PROGRESS_UID);

  /** One entry per tour, the most recent one if concurrent saves created duplicates. */
  const listForUser = async (userId: number): Promise<ProgressEntry[]> => {
    const found = (await rows().findMany({
      where: { user: userId },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    })) as ProgressRow[];
    const latest = new Map<string, ProgressEntry>();
    for (const row of found) {
      if (!latest.has(row.tour)) {
        latest.set(row.tour, toEntry(row));
      }
    }
    return [...latest.values()];
  };

  const save = async (userId: number, tour: string, input: ProgressInput) => {
    const data = {
      tourVersion: input.tourVersion,
      status: input.status,
      step: input.step ?? null,
      dismissed: input.dismissed ?? null,
    };
    const { count } = await rows().updateMany({ where: { user: userId, tour }, data });
    if (count === 0) {
      await rows().create({ data: { user: userId, tour, ...data } });
    }
  };

  const reset = async (userId: number, tour: string) => {
    await rows().deleteMany({ where: { user: userId, tour } });
  };

  const removeForUser = async (userId: number) => {
    await rows().deleteMany({ where: { user: userId } });
  };

  /** Removes progress of admin users that no longer exist. */
  const removeOrphans = async () => {
    const users = (await strapi.db.query('admin::user').findMany({ select: ['id'] })) as Array<{
      id: number;
    }>;
    await rows().deleteMany({ where: { user: { $notIn: users.map((user) => user.id) } } });
  };

  return { listForUser, save, reset, removeForUser, removeOrphans };
};

export type ProgressService = ReturnType<typeof progress>;

export const getProgressService = (strapi: Core.Strapi) =>
  strapi.plugin(PLUGIN_ID).service('progress') as ProgressService;

export default progress;
