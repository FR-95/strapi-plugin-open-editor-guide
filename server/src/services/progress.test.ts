import type { Core } from '@strapi/strapi';
import { beforeEach, describe, expect, it } from 'vitest';

import progress, { PROGRESS_UID } from './progress';

type Row = Record<string, unknown> & { id: number };
type Where = Record<string, unknown>;

/** In-memory stand-in for the parts of the query engine the service uses. */
const createDatabase = (adminUserIds: number[]) => {
  const rows: Row[] = [];
  let nextId = 1;
  let clock = 0;
  const matches = (row: Row, where: Where) =>
    Object.entries(where).every(([key, condition]) =>
      condition !== null && typeof condition === 'object' && '$notIn' in condition
        ? !(condition.$notIn as unknown[]).includes(row[key])
        : row[key] === condition
    );
  const touch = () => new Date(Date.UTC(2026, 0, 1, 0, 0, clock++)).toISOString();

  const query = (uid: string) => {
    if (uid === 'admin::user') {
      return { findMany: async () => adminUserIds.map((id) => ({ id })) };
    }
    expect(uid).toBe(PROGRESS_UID);
    return {
      findMany: async ({ where }: { where: Where }) =>
        rows
          .filter((row) => matches(row, where))
          .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)) || b.id - a.id),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: nextId++, ...data, updatedAt: touch() };
        rows.push(row);
        return row;
      },
      updateMany: async ({ where, data }: { where: Where; data: Record<string, unknown> }) => {
        const found = rows.filter((row) => matches(row, where));
        for (const row of found) {
          Object.assign(row, data, { updatedAt: touch() });
        }
        return { count: found.length };
      },
      deleteMany: async ({ where }: { where: Where }) => {
        const kept = rows.filter((row) => !matches(row, where));
        const count = rows.length - kept.length;
        rows.splice(0, rows.length, ...kept);
        return { count };
      },
    };
  };
  return { rows, strapi: { db: { query } } as unknown as Core.Strapi };
};

let database: ReturnType<typeof createDatabase>;
let service: ReturnType<typeof progress>;

beforeEach(() => {
  database = createDatabase([1, 2]);
  service = progress({ strapi: database.strapi });
});

describe('progress service', () => {
  it('creates one entry per user and tour and updates it afterwards', async () => {
    await service.save(1, 'article-basics', { tourVersion: 1, status: 'started', step: 'title' });
    await service.save(1, 'article-basics', { tourVersion: 1, status: 'completed' });

    expect(database.rows).toHaveLength(1);
    expect(await service.listForUser(1)).toEqual([
      {
        tour: 'article-basics',
        tourVersion: 1,
        status: 'completed',
        step: null,
        dismissed: [],
        updatedAt: expect.any(String),
      },
    ]);
  });

  it('keeps the dismissed hints of a hints file', async () => {
    await service.save(1, 'article-hints', {
      tourVersion: 2,
      status: 'started',
      dismissed: ['slug'],
    });
    await service.save(1, 'article-hints', {
      tourVersion: 2,
      status: 'started',
      dismissed: ['slug', 'cover'],
    });

    expect(await service.listForUser(1)).toEqual([
      expect.objectContaining({
        tour: 'article-hints',
        tourVersion: 2,
        dismissed: ['slug', 'cover'],
      }),
    ]);
  });

  it('keeps users apart', async () => {
    await service.save(1, 'article-basics', { tourVersion: 1, status: 'completed' });
    expect(await service.listForUser(2)).toEqual([]);
  });

  it('returns the most recent entry when concurrent saves created duplicates', async () => {
    database.rows.push(
      {
        id: 10,
        user: 1,
        tour: 'a',
        tourVersion: 1,
        status: 'started',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 11,
        user: 1,
        tour: 'a',
        tourVersion: 2,
        status: 'completed',
        updatedAt: '2026-01-02T00:00:00.000Z',
      }
    );
    expect((await service.listForUser(1)).map((entry) => entry.status)).toEqual(['completed']);
  });

  it('resets one tour of one user', async () => {
    await service.save(1, 'a', { tourVersion: 1, status: 'completed' });
    await service.save(1, 'b', { tourVersion: 1, status: 'completed' });
    await service.save(2, 'a', { tourVersion: 1, status: 'completed' });

    await service.reset(1, 'a');

    expect(database.rows.map((row) => `${row.user}:${row.tour}`).sort()).toEqual(['1:b', '2:a']);
  });

  it('removes the progress of deleted and unknown users', async () => {
    await service.save(1, 'a', { tourVersion: 1, status: 'completed' });
    await service.save(2, 'a', { tourVersion: 1, status: 'completed' });
    database.rows.push({ id: 99, user: 3, tour: 'a', tourVersion: 1, status: 'started' });

    await service.removeForUser(2);
    await service.removeOrphans();

    expect(database.rows.map((row) => row.user)).toEqual([1]);
  });
});
