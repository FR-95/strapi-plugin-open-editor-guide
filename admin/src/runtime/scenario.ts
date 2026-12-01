import { editViewPath } from './navigation';
import { localize } from './text';
import type {
  ContentTypeInfo,
  LayoutField,
  RuntimeStep,
  ScenarioStep,
  ScenarioTour,
  StepLocation,
} from './types';

/** The running scenario: kept in session storage while the editor moves between views. */
export interface ScenarioState {
  tourId: string;
  segment: number;
  /** True while the plugin leads on: the view of the segment starts it by itself. */
  resume: boolean;
  /** A builder preview runs from this copy and records no progress. */
  preview?: ScenarioTour;
}

const KEY = 'open-editor-guide:scenario';

export const readScenario = (): ScenarioState | undefined => {
  try {
    const stored = sessionStorage.getItem(KEY);
    return stored ? (JSON.parse(stored) as ScenarioState) : undefined;
  } catch {
    return undefined;
  }
};

export const writeScenario = (state: ScenarioState) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Without session storage a scenario cannot continue in the next view.
  }
};

export const clearScenario = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear without session storage.
  }
};

/** Consecutive steps at the same location; driver.js runs one segment per view. */
export interface Segment {
  location: StepLocation;
  steps: ScenarioStep[];
  /** Index of the first step of the segment in the tour. */
  first: number;
}

export const sameLocation = (a: StepLocation, b: StepLocation) =>
  a.view === b.view && a.contentType === b.contentType;

export const segmentsOf = (tour: ScenarioTour): Segment[] => {
  const segments: Segment[] = [];
  tour.steps.forEach((step, index) => {
    const last = segments.at(-1);
    if (last && sameLocation(last.location, step.location)) {
      last.steps.push(step);
    } else {
      segments.push({ location: step.location, steps: [step], first: index });
    }
  });
  return segments;
};

export const locationPath = (location: StepLocation, info: ContentTypeInfo | undefined) =>
  location.view === 'list'
    ? `/content-manager/collection-types/${location.contentType}`
    : editViewPath(location.contentType, info?.kind, info?.canCreate);

interface SegmentLabels {
  /** driver.js placeholders, as in TourLabels.progress. */
  progress: string;
  continueTo: (name: string) => string;
}

/** Steps of one segment, numbered across the whole tour; the last one names the next view. */
export const segmentSteps = (
  tour: ScenarioTour,
  index: number,
  locale: string,
  labels: SegmentLabels,
  layout?: LayoutField[]
): RuntimeStep[] => {
  const segments = segmentsOf(tour);
  const segment = segments[index];
  const next = segments[index + 1];
  const nextName =
    next &&
    (tour.contentTypes?.[next.location.contentType]?.displayName ?? next.location.contentType);
  return segment.steps.map((step, offset) => ({
    id: step.id,
    target: step.target,
    title: localize(step.title, locale) ?? '',
    body: localize(step.body, locale),
    placement: step.placement,
    field:
      step.target.type === 'field'
        ? layout?.find((field) => step.target.type === 'field' && field.name === step.target.field)
        : undefined,
    progress: labels.progress
      .replace('{{current}}', String(segment.first + offset + 1))
      .replace('{{total}}', String(tour.steps.length)),
    doneLabel:
      nextName && offset === segment.steps.length - 1 ? labels.continueTo(nextName) : undefined,
  }));
};
