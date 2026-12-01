import { getFetchClient, useFetchClient } from '@strapi/strapi/admin';
import { useCallback, useEffect, useState } from 'react';

import { PLUGIN_ID } from './pluginId';
import type { HintsFile, ProgressEntry, ProgressStatus, Tour, TourFile } from './runtime/types';

const BASE = `/${PLUGIN_ID}`;
const STEP_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Tours and hints the signed-in user may see and the progress; both undefined while loading. */
export const useGuideData = () => {
  const { get } = useFetchClient();
  const [tours, setTours] = useState<Tour[]>();
  const [hints, setHints] = useState<HintsFile[]>();
  const [progress, setProgress] = useState<ProgressEntry[]>([]);

  useEffect(() => {
    let current = true;
    Promise.all([
      get<{ data: TourFile[] }>(`${BASE}/tours`),
      get<{ data: ProgressEntry[] }>(`${BASE}/progress`),
    ])
      .then(([tourResponse, progressResponse]) => {
        if (current) {
          const files = tourResponse.data.data;
          setTours(files.filter((file): file is Tour => file.kind !== 'hints'));
          setHints(files.filter((file): file is HintsFile => file.kind === 'hints'));
          setProgress(progressResponse.data.data);
        }
      })
      .catch(() => {
        if (current) {
          setTours([]);
          setHints([]);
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

  /** Stores which hints of a file the user dismissed; all of them means the file is done. */
  const saveDismissedHints = useCallback((file: HintsFile, dismissed: string[]) => {
    const status: ProgressStatus = dismissed.length >= file.hints.length ? 'completed' : 'started';
    setProgress((entries) => [
      ...entries.filter((entry) => entry.tour !== file.id),
      {
        tour: file.id,
        tourVersion: file.version,
        status,
        step: null,
        dismissed,
        updatedAt: new Date().toISOString(),
      },
    ]);
    getFetchClient()
      .put(`${BASE}/progress/${file.id}`, { tourVersion: file.version, status, dismissed })
      .catch(() => undefined);
  }, []);

  /** Forgets the progress: an auto-start tour opens again, dismissed hints show again. */
  const resetProgress = useCallback(async (tour: Pick<TourFile, 'id'>) => {
    await getFetchClient().del(`${BASE}/progress/${tour.id}`);
    setProgress((entries) => entries.filter((entry) => entry.tour !== tour.id));
  }, []);

  return { tours, hints, progress, saveProgress, saveDismissedHints, resetProgress };
};
