import { getFetchClient, isFetchError, useFetchClient } from '@strapi/strapi/admin';
import { useCallback, useEffect, useState } from 'react';

import { PLUGIN_ID } from '../pluginId';
import { toPayload } from './draft';
import type { BuilderOverview, BuilderSchema, TourDraft } from './types';

const BASE = `/${PLUGIN_ID}/builder`;

export const useBuilderData = () => {
  const { get } = useFetchClient();
  const [overview, setOverview] = useState<BuilderOverview>();
  const [schema, setSchema] = useState<BuilderSchema>();
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [tours, model] = await Promise.all([
        get<{ data: BuilderOverview }>(`${BASE}/tours`),
        get<{ data: BuilderSchema }>(`${BASE}/schema`),
      ]);
      setOverview(tours.data.data);
      setSchema(model.data.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [get]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { overview, schema, failed, reload, setOverview };
};

export interface SaveResponse {
  data: TourDraft;
  meta: { warnings: string[] };
}

export const saveTour = async (draft: TourDraft, isNew: boolean) => {
  const client = getFetchClient();
  const payload = toPayload(draft);
  const response = isNew
    ? await client.post<SaveResponse>(`${BASE}/tours`, payload)
    : await client.put<SaveResponse>(`${BASE}/tours/${payload.id}`, payload);
  return response.data;
};

export const deleteTour = async (id: string) => {
  await getFetchClient().del(`${BASE}/tours/${id}`);
};

/** The validation messages of a rejected tour, else the error message of the request. */
export const errorMessagesOf = (error: unknown): string[] => {
  if (isFetchError(error)) {
    const apiError = error.response?.data.error;
    const details = (apiError?.details as { errors?: unknown } | undefined)?.errors;
    if (Array.isArray(details) && details.every((item) => typeof item === 'string')) {
      return details;
    }
    if (apiError?.message) {
      return [apiError.message];
    }
  }
  return [error instanceof Error ? error.message : String(error)];
};

const pause = (milliseconds: number) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

const isUp = async () => {
  try {
    return (await fetch('/_health', { cache: 'no-store' })).ok;
  } catch {
    return false;
  }
};

/**
 * strapi develop restarts shortly after a tour file changes, as after a Content-Type Builder
 * change. Waits until the server has gone down and answers again; without a restart within
 * five seconds (for example when the folder is not watched) it returns.
 */
export const waitForRestart = async () => {
  let restarting = false;
  for (let attempt = 0; attempt < 20 && !restarting; attempt += 1) {
    await pause(250);
    restarting = !(await isUp());
  }
  for (let attempt = 0; restarting && attempt < 120; attempt += 1) {
    await pause(1000);
    restarting = !(await isUp());
  }
};
