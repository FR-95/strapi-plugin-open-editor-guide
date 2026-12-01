import { Button, Flex, Typography } from '@strapi/design-system';
import { ArrowClockwise, Play } from '@strapi/icons';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useIntl } from 'react-intl';

import { useGuideData } from '../api';
import { PANEL_ATTRIBUTE, RUNNER_ATTRIBUTE } from '../runtime/anchors';
import { isTourActive, runTour } from '../runtime/engine';
import { useTourLabels } from '../runtime/labels';
import { PopoverStyles } from '../runtime/PopoverStyles';
import { clearPreviewTour, peekPreviewTour, takePendingTour } from '../runtime/pending';
import { buildSteps } from '../runtime/steps';
import { localize } from '../runtime/text';
import type {
  ContentTypeTour,
  LayoutField,
  ProgressEntry,
  ProgressStatus,
  Tour,
} from '../runtime/types';
import { type ScenarioControls, useScenario, useStopTourOnLeave } from '../runtime/useScenario';
import { useEditLayoutFields } from '../strapi/unstable';
import { getTranslation } from '../utils/getTranslation';

const isCurrent = (tour: Tour, entry: ProgressEntry) =>
  entry.tour === tour.id && entry.tourVersion >= tour.version;

interface TourListProps {
  tours: ContentTypeTour[];
  progress: ProgressEntry[];
  layout: LayoutField[] | undefined;
  preview: ContentTypeTour | undefined;
  scenario: ScenarioControls;
  onSave: (tour: Tour, status: ProgressStatus, step?: string) => void;
}

const TourList = ({ tours, progress, layout, preview, scenario, onSave }: TourListProps) => {
  const { formatMessage, locale } = useIntl();

  const labels = useTourLabels();

  const start = useCallback(
    (tour: ContentTypeTour) => {
      onSave(tour, 'started');
      runTour(buildSteps(tour, layout, locale), labels, ({ status, step }) =>
        onSave(tour, status, step)
      );
    },
    [layout, locale, labels, onSave]
  );

  // Decide once, when the layout is known: a preview from the builder, a use case tour that goes
  // on here (useScenario runs it), a tour started from the overview, else the first auto-start
  // tour this user has not seen in its current version. A remounted panel leaves a running tour.
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current || !layout) {
      return;
    }
    decided.current = true;
    if (preview) {
      clearPreviewTour();
      runTour(buildSteps(preview, layout, locale), labels, () => undefined);
      return;
    }
    if (scenario.active) {
      return;
    }
    const pending = takePendingTour(tours.map((tour) => tour.id));
    if (isTourActive()) {
      return;
    }
    const tour =
      tours.find((candidate) => candidate.id === pending) ??
      tours.find(
        (candidate) => candidate.autoStart && !progress.some((entry) => isCurrent(candidate, entry))
      );
    if (tour) {
      start(tour);
    }
  }, [layout, preview, scenario.active, locale, labels, tours, progress, start]);

  useStopTourOnLeave();

  return (
    <div {...{ [PANEL_ATTRIBUTE]: '', [RUNNER_ATTRIBUTE]: '' }}>
      <PopoverStyles />
      <Flex direction="column" alignItems="stretch" gap={4}>
        {preview ? (
          <Typography variant="pi" textColor="neutral600">
            {formatMessage(
              {
                id: getTranslation('panel.preview'),
                defaultMessage: 'Preview from the builder: {title}',
              },
              { title: localize(preview.title, locale) }
            )}
          </Typography>
        ) : null}
        {scenario.paused ? (
          <Flex direction="column" alignItems="stretch" gap={2}>
            <Flex direction="column" alignItems="flex-start" gap={1}>
              <Typography variant="omega" fontWeight="semiBold">
                {localize(scenario.paused.title, locale)}
              </Typography>
              <Typography variant="pi" textColor="neutral600">
                {formatMessage({ id: getTranslation('panel.paused'), defaultMessage: 'Paused' })}
              </Typography>
            </Flex>
            <Button variant="secondary" startIcon={<Play />} fullWidth onClick={scenario.resume}>
              {formatMessage({
                id: getTranslation('panel.resume'),
                defaultMessage: 'Continue tour',
              })}
            </Button>
          </Flex>
        ) : null}
        {tours.map((tour) => {
          const completed = progress.some(
            (entry) => isCurrent(tour, entry) && entry.status === 'completed'
          );
          const summary = localize(tour.summary, locale);
          return (
            <Flex key={tour.id} direction="column" alignItems="stretch" gap={2}>
              <Flex direction="column" alignItems="flex-start" gap={1}>
                <Typography variant="omega" fontWeight="semiBold">
                  {localize(tour.title, locale)}
                </Typography>
                {summary ? (
                  <Typography variant="pi" textColor="neutral600">
                    {summary}
                  </Typography>
                ) : null}
                {completed ? (
                  <Typography variant="pi" textColor="success600">
                    {formatMessage({
                      id: getTranslation('panel.completed'),
                      defaultMessage: 'Completed',
                    })}
                  </Typography>
                ) : null}
              </Flex>
              <Button
                variant={completed ? 'tertiary' : 'secondary'}
                startIcon={completed ? <ArrowClockwise /> : <Play />}
                fullWidth
                onClick={() => start(tour)}
              >
                {completed
                  ? formatMessage({
                      id: getTranslation('panel.restart'),
                      defaultMessage: 'Restart tour',
                    })
                  : formatMessage({
                      id: getTranslation('panel.start'),
                      defaultMessage: 'Start tour',
                    })}
              </Button>
            </Flex>
          );
        })}
      </Flex>
    </div>
  );
};

/** Side panel of the Content Manager edit view; renders nothing without a tour for the model. */
export const GuidePanel = ({ model }: { model: string }) => {
  const { formatMessage } = useIntl();
  const { tours, progress, saveProgress } = useGuideData();
  const layout = useEditLayoutFields(model);
  const forModel = useMemo(
    () =>
      (tours ?? []).filter(
        (tour): tour is ContentTypeTour => tour.kind === 'contentType' && tour.contentType === model
      ),
    [tours, model]
  );
  const preview = useMemo(() => peekPreviewTour(model), [model]);
  const scenario = useScenario({
    location: { view: 'edit', contentType: model },
    tours,
    ready: layout !== undefined,
    layout,
    onSave: saveProgress,
  });

  if (forModel.length === 0 && !preview && !scenario.active) {
    return null;
  }
  return {
    title: formatMessage({ id: getTranslation('panel.title'), defaultMessage: 'Guide' }),
    content: (
      <TourList
        key={model}
        tours={forModel}
        progress={progress}
        layout={layout}
        preview={preview}
        scenario={scenario}
        onSave={saveProgress}
      />
    ),
  };
};
