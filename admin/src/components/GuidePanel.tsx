import { Button, Flex, Typography } from '@strapi/design-system';
import { ArrowClockwise, Play } from '@strapi/icons';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useIntl } from 'react-intl';

import { useGuideData } from '../api';
import { PANEL_ATTRIBUTE } from '../runtime/anchors';
import { runTour, stopTour, type TourLabels } from '../runtime/engine';
import { PopoverStyles } from '../runtime/PopoverStyles';
import { clearPreviewTour, peekPreviewTour, takePendingTour } from '../runtime/pending';
import { buildSteps } from '../runtime/steps';
import { localize } from '../runtime/text';
import type { LayoutField, ProgressEntry, ProgressStatus, Tour } from '../runtime/types';
import { useEditLayoutFields } from '../strapi/unstable';
import { getTranslation } from '../utils/getTranslation';

const isCurrent = (tour: Tour, entry: ProgressEntry) =>
  entry.tour === tour.id && entry.tourVersion >= tour.version;

interface TourListProps {
  tours: Tour[];
  progress: ProgressEntry[];
  layout: LayoutField[] | undefined;
  preview: Tour | undefined;
  onSave: (tour: Tour, status: ProgressStatus, step?: string) => void;
}

const TourList = ({ tours, progress, layout, preview, onSave }: TourListProps) => {
  const { formatMessage, locale } = useIntl();

  const labels = useMemo<TourLabels>(
    () => ({
      next: formatMessage({ id: getTranslation('tour.next'), defaultMessage: 'Next' }),
      previous: formatMessage({ id: getTranslation('tour.previous'), defaultMessage: 'Back' }),
      done: formatMessage({ id: getTranslation('tour.done'), defaultMessage: 'Done' }),
      close: formatMessage({ id: getTranslation('tour.close'), defaultMessage: 'Close tour' }),
      progress: formatMessage(
        { id: getTranslation('tour.progress'), defaultMessage: '{current} of {total}' },
        { current: '{{current}}', total: '{{total}}' }
      ),
    }),
    [formatMessage]
  );

  const start = useCallback(
    (tour: Tour) => {
      onSave(tour, 'started');
      runTour(buildSteps(tour, layout, locale), labels, ({ status, step }) =>
        onSave(tour, status, step)
      );
    },
    [layout, locale, labels, onSave]
  );

  // Decide once, when the layout is known: a preview from the builder, a tour started from the
  // overview, else the first auto-start tour this user has not seen in its current version.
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
    const pending = takePendingTour(tours.map((tour) => tour.id));
    const tour =
      tours.find((candidate) => candidate.id === pending) ??
      tours.find(
        (candidate) => candidate.autoStart && !progress.some((entry) => isCurrent(candidate, entry))
      );
    if (tour) {
      start(tour);
    }
  }, [layout, preview, locale, labels, tours, progress, start]);

  // Panels can remount without leaving the view; stop only when no panel is left.
  useEffect(
    () => () => {
      window.setTimeout(() => {
        if (!document.querySelector(`[${PANEL_ATTRIBUTE}]`)) {
          stopTour();
        }
      }, 0);
    },
    []
  );

  return (
    <div {...{ [PANEL_ATTRIBUTE]: '' }}>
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

/** Side panel of the Content Manager edit view; renders nothing without tours for the model. */
export const GuidePanel = ({ model }: { model: string }) => {
  const { formatMessage } = useIntl();
  const { tours, progress, saveProgress } = useGuideData();
  const layout = useEditLayoutFields(model);
  const forModel = useMemo(
    () => (tours ?? []).filter((tour) => tour.contentType === model),
    [tours, model]
  );
  const preview = useMemo(() => peekPreviewTour(model), [model]);

  if (forModel.length === 0 && !preview) {
    return null;
  }
  return {
    title: formatMessage({ id: getTranslation('panel.title'), defaultMessage: 'Guide' }),
    content: (
      <TourList
        tours={forModel}
        progress={progress}
        layout={layout}
        preview={preview}
        onSave={saveProgress}
      />
    ),
  };
};
