import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import { useNavigate } from 'react-router-dom';

import { getTranslation } from '../utils/getTranslation';
import { RUNNER_ATTRIBUTE } from './anchors';
import { runTour, stopTour } from './engine';
import { useTourLabels } from './labels';
import {
  clearScenario,
  locationPath,
  readScenario,
  type ScenarioState,
  sameLocation,
  segmentSteps,
  segmentsOf,
  writeScenario,
} from './scenario';
import type { LayoutField, ProgressStatus, ScenarioTour, StepLocation, Tour } from './types';

interface ScenarioOptions {
  location: StepLocation;
  tours: Tour[] | undefined;
  /** False while the view cannot show the segment yet, for example while the layout loads. */
  ready: boolean;
  layout?: LayoutField[];
  onSave: (tour: Tour, status: ProgressStatus, step?: string) => void;
}

/** Counts runs across views: a remounted view starts the segment again and replaces the run. */
let latestRun = 0;

/** Runs the segment of the current scenario that belongs to this view (ADR 0008). */
export const useScenario = ({ location, tours, ready, layout, onSave }: ScenarioOptions) => {
  const navigate = useNavigate();
  const { formatMessage, locale } = useIntl();
  const labels = useTourLabels();
  const { view, contentType } = location;
  const [state, setState] = useState<ScenarioState | undefined>(readScenario);
  const handled = useRef<string>();

  // The edit view panel stays mounted when the editor moves to another content type: read the
  // stored state again for the new view, during render as React recommends for prop changes.
  const locationKey = `${view}:${contentType}`;
  const [readFor, setReadFor] = useState(locationKey);
  if (readFor !== locationKey) {
    setReadFor(locationKey);
    setState(readScenario());
  }

  const tour = useMemo(
    () =>
      state?.preview ??
      tours?.find(
        (candidate): candidate is ScenarioTour =>
          candidate.kind === 'scenario' && candidate.id === state?.tourId
      ),
    [state, tours]
  );

  // The tour was removed or is no longer visible to this user.
  useEffect(() => {
    if (state && !state.preview && tours && !tour) {
      clearScenario();
      setState(undefined);
    }
  }, [state, tours, tour]);

  const segments = useMemo(() => (tour ? segmentsOf(tour) : []), [tour]);
  const segment = state ? segments[state.segment] : undefined;
  const here = Boolean(segment && sameLocation(segment.location, { view, contentType }));

  const run = useCallback(() => {
    if (!state || !tour || !segment) {
      return;
    }
    const record = !state.preview;
    const next = segments[state.segment + 1];
    const running = { ...state, resume: true };
    writeScenario(running);
    setState(running);
    handled.current = `${state.tourId}:${state.segment}`;
    latestRun += 1;
    const thisRun = latestRun;
    if (state.segment === 0 && record) {
      onSave(tour, 'started');
    }
    const continueTo = (name: string) =>
      formatMessage(
        { id: getTranslation('tour.continue'), defaultMessage: 'Continue: {name}' },
        { name }
      );
    const steps = segmentSteps(
      tour,
      state.segment,
      locale,
      { progress: labels.progress, continueTo },
      layout
    );
    runTour(steps, labels, (result) => {
      if (result.stopped && thisRun !== latestRun) {
        return;
      }
      if (result.status === 'completed' && next) {
        const following = { ...running, segment: state.segment + 1 };
        writeScenario(following);
        setState(following);
        navigate(locationPath(next.location, tour.contentTypes?.[next.location.contentType]));
      } else if (result.status === 'completed') {
        clearScenario();
        setState(undefined);
        if (record) {
          onSave(tour, 'completed');
        }
      } else if (result.stopped) {
        const paused = { ...running, resume: false };
        writeScenario(paused);
        setState(paused);
      } else {
        clearScenario();
        setState(undefined);
        if (record) {
          onSave(tour, 'dismissed', result.step);
        }
      }
    });
  }, [state, tour, segment, segments, locale, labels, layout, formatMessage, navigate, onSave]);

  useEffect(() => {
    if (ready && here && state?.resume && handled.current !== `${state.tourId}:${state.segment}`) {
      run();
    }
  }, [ready, here, state, run]);

  return {
    /** A segment of the scenario belongs to this view, running or paused. */
    active: here,
    paused: here && state && !state.resume ? tour : undefined,
    resume: run,
  };
};

export type ScenarioControls = ReturnType<typeof useScenario>;

/**
 * Views can remount without the editor leaving them, for example when Strapi adds the locale to
 * the URL; stop only when the path changed and no runner is left.
 */
export const useStopTourOnLeave = () => {
  useEffect(() => {
    const path = window.location.pathname;
    return () => {
      window.setTimeout(() => {
        if (window.location.pathname !== path && !document.querySelector(`[${RUNNER_ATTRIBUTE}]`)) {
          stopTour();
        }
      }, 0);
    };
  }, []);
};
