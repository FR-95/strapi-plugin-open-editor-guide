import { getFetchClient, useFetchClient } from '@strapi/strapi/admin';
import { useCallback, useEffect, useState } from 'react';

import { PLUGIN_ID } from './pluginId';
import type { ProgressEntry, ProgressStatus, Tour } from './runtime/types';

const BASE = `/${PLUGIN_ID}`;
const STEP_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Tours the signed-in user may see and their progress; `tours` is undefined while loading. */
export const useGuideData = () => {
  const { get } = useFetchClient();
  const [tours, setTours] = useState<Tour[]>();
  const [progress, setProgress] = useState<ProgressEntry[]>([]);

  useEffect(() => {
    let current = true;
    Promise.all([
      get<{ data: Tour[] }>(`${BASE}/tours`),
      get<{ data: ProgressEntry[] }>(`${BASE}/progress`),
    ])
      .then(([tourResponse, progressResponse]) => {
        if (current) {
          setTours(tourResponse.data.data);
          setProgress(progressResponse.data.data);
        }
      })
      .catch(() => {
        if (current) {
          setTours([]);
        }
      });
    return () => {
      current = false;
    };
  }, [get]);

  /** Uses getFetchClient: requests of useFetchClient are aborted when the edit view unmounts. */
  const saveProgress = useCallback((tour: Tour, status: ProgressStatus, step?: string) => {
    setProgress((entries) => [
      ...entries.filter((entry) => entry.tour !== tour.id),
      {
        tour: tour.id,
        tourVersion: tour.version,
        status,
        step: step ?? null,
        updatedAt: new Date().toISOString(),
      },
    ]);
    const body = {
      tourVersion: tour.version,
      status,
      ...(step && STEP_ID.test(step) ? { step } : {}),
    };
    getFetchClient()
      .put(`${BASE}/progress/${tour.id}`, body)
      .catch(() => undefined);
  }, []);

  /** Forgets the progress, so an auto-start tour opens again on the next visit. */
  const resetProgress = useCallback(async (tour: Tour) => {
    await getFetchClient().del(`${BASE}/progress/${tour.id}`);
    setProgress((entries) => entries.filter((entry) => entry.tour !== tour.id));
  }, []);

  return { tours, progress, saveProgress, resetProgress };
};
