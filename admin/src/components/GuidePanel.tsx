import { Button, Flex, Typography } from '@strapi/design-system';
import { ArrowClockwise, Eye, Play } from '@strapi/icons';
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
  HintsFile,
  LayoutField,
  ProgressEntry,
  ProgressStatus,
  Tour,
} from '../runtime/types';
import { useFieldHints } from '../runtime/useFieldHints';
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
  /** Title of a tour or hints file previewed from the builder. */
  previewTitle: string | undefined;
  scenario: ScenarioControls;
  hints: ReturnType<typeof useFieldHints>;
  onSave: (tour: Tour, status: ProgressStatus, step?: string) => void;
}

const TourList = ({
  tours,
  progress,
  layout,
  preview,
  previewTitle,
  scenario,
  hints,
  onSave,
}: TourListProps) => {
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
        {previewTitle ? (
          <Typography variant="pi" textColor="neutral600">
            {formatMessage(
              {
                id: getTranslation('panel.preview'),
                defaultMessage: 'Preview from the builder: {title}',
              },
              { title: previewTitle }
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
        {hints.count > 0 ? (
          <Flex direction="column" alignItems="stretch" gap={2}>
            <Typography variant="pi" textColor="neutral600">
              {formatMessage({
                id: getTranslation('panel.hints'),
                defaultMessage: 'Dots next to fields open hints.',
              })}
            </Typography>
            {hints.dismissed > 0 ? (
              <Button variant="tertiary" startIcon={<Eye />} fullWidth onClick={hints.restore}>
                {formatMessage(
                  {
                    id: getTranslation('panel.hintsRestore'),
                    defaultMessage: 'Show hidden hints again ({count})',
                  },
                  { count: hints.dismissed }
                )}
              </Button>
            ) : null}
          </Flex>
        ) : null}
      </Flex>
    </div>
  );
};

/** Side panel of the Content Manager edit view; renders nothing without a tour for the model. */
/** A preview stores no progress; one shared empty list keeps the hints from restarting. */
const NO_PROGRESS: ProgressEntry[] = [];

export const GuidePanel = ({ model }: { model: string }) => {
  const { formatMessage, locale } = useIntl();
  const { tours, hints, progress, saveProgress, saveDismissedHints, resetProgress } =
    useGuideData();
  const layout = useEditLayoutFields(model);
  const forModel = useMemo(
    () =>
      (tours ?? []).filter(
        (tour): tour is ContentTypeTour => tour.kind === 'contentType' && tour.contentType === model
      ),
    [tours, model]
  );
  const preview = useMemo(() => peekPreviewTour(model), [model]);
  const tourPreview = preview?.kind === 'contentType' ? preview : undefined;
  const hintsPreview = preview?.kind === 'hints' ? preview : undefined;
  const hintFiles = useMemo(
    (): HintsFile[] =>
      hintsPreview ? [hintsPreview] : (hints ?? []).filter((file) => file.contentType === model),
    [hints, model, hintsPreview]
  );
  useEffect(() => {
    if (hintsPreview) {
      clearPreviewTour();
    }
  }, [hintsPreview]);
  const fieldHints = useFieldHints({
    files: hintFiles,
    layout,
    progress: hintsPreview ? NO_PROGRESS : progress,
    onDismiss: hintsPreview ? undefined : saveDismissedHints,
    onRestore: hintsPreview ? undefined : resetProgress,
  });
  const previewTitle = tourPreview
    ? localize(tourPreview.title, locale)
    : hintsPreview
      ? formatMessage({ id: getTranslation('hints.title'), defaultMessage: 'Hints' })
      : undefined;
  const scenario = useScenario({
    location: { view: 'edit', contentType: model },
    tours,
    ready: layout !== undefined,
    layout,
    onSave: saveProgress,
  });

  if (forModel.length === 0 && hintFiles.length === 0 && !preview && !scenario.active) {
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
        preview={tourPreview}
        previewTitle={previewTitle}
        scenario={scenario}
        hints={fieldHints}
        onSave={saveProgress}
      />
    ),
  };
};
