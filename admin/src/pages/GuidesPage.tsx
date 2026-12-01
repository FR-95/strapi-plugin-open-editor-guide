import { Box, Button, EmptyStateLayout, Flex, Grid, Typography } from '@strapi/design-system';
import { ArrowClockwise, Play } from '@strapi/icons';
import { Layouts, Page, useNotification } from '@strapi/strapi/admin';
import { useMemo } from 'react';
import { useIntl } from 'react-intl';
import { useNavigate } from 'react-router-dom';

import { useGuideData } from '../api';
import { editViewPath } from '../runtime/navigation';
import { setPendingTour } from '../runtime/pending';
import { localize } from '../runtime/text';
import type { ContentTypeTour, ProgressEntry } from '../runtime/types';
import { getTranslation } from '../utils/getTranslation';

/** Without create permission the list opens; the tour starts in the entry the editor opens. */
const startPathOf = (tour: ContentTypeTour) => {
  const info = tour.contentTypes?.[tour.contentType];
  return editViewPath(tour.contentType, info?.kind, info?.canCreate);
};

interface TourCardProps {
  tour: ContentTypeTour;
  entry: ProgressEntry | undefined;
  onStart: () => void;
  onReset: () => void;
}

const TourCard = ({ tour, entry, onStart, onReset }: TourCardProps) => {
  const { formatMessage, locale } = useIntl();
  const message = (id: string, defaultMessage: string) =>
    formatMessage({ id: getTranslation(id), defaultMessage });
  const completed = entry?.status === 'completed';
  const summary = localize(tour.summary, locale);
  const info = tour.contentTypes?.[tour.contentType];
  const opensList = info?.canCreate === false;

  return (
    <Box padding={6} background="neutral0" hasRadius shadow="tableShadow" height="100%">
      <Flex direction="column" alignItems="stretch" gap={4} height="100%">
        <Flex direction="column" alignItems="flex-start" gap={2}>
          <Typography variant="sigma" textColor="neutral600">
            {info?.displayName ?? tour.contentType}
          </Typography>
          <Typography tag="h3" variant="delta">
            {localize(tour.title, locale)}
          </Typography>
          {summary ? <Typography textColor="neutral600">{summary}</Typography> : null}
          {entry ? (
            <Typography variant="pi" textColor={completed ? 'success600' : 'neutral600'}>
              {completed
                ? message('panel.completed', 'Completed')
                : message('guides.started', 'Started')}
            </Typography>
          ) : null}
        </Flex>
        <Flex gap={2} wrap="wrap" marginTop="auto">
          <Button startIcon={<Play />} onClick={onStart}>
            {completed
              ? message('panel.restart', 'Restart tour')
              : message('panel.start', 'Start tour')}
          </Button>
          {entry ? (
            <Button variant="tertiary" startIcon={<ArrowClockwise />} onClick={onReset}>
              {message('guides.reset', 'Reset progress')}
            </Button>
          ) : null}
        </Flex>
        {opensList ? (
          <Typography variant="pi" textColor="neutral600">
            {message('guides.opensList', 'Opens the list; the tour starts in the entry you open.')}
          </Typography>
        ) : null}
      </Flex>
    </Box>
  );
};

/** Overview for editors: all tours they may see, grouped by category. */
const GuidesPage = () => {
  const { formatMessage, locale } = useIntl();
  const navigate = useNavigate();
  const { toggleNotification } = useNotification();
  const { tours, progress, resetProgress } = useGuideData();
  const title = formatMessage({
    id: getTranslation('guides.title'),
    defaultMessage: 'Guided Tours',
  });

  const groups = useMemo(() => {
    const byCategory = new Map<string, ContentTypeTour[]>();
    for (const tour of tours ?? []) {
      if (tour.kind !== 'contentType') {
        continue;
      }
      const category = localize(tour.category, locale) ?? '';
      byCategory.set(category, [...(byCategory.get(category) ?? []), tour]);
    }
    return [...byCategory.entries()];
  }, [tours, locale]);

  const start = (tour: ContentTypeTour) => {
    setPendingTour(tour.id);
    navigate(startPathOf(tour));
  };

  const reset = (tour: ContentTypeTour) => {
    resetProgress(tour).catch(() =>
      toggleNotification({
        type: 'danger',
        message: formatMessage({
          id: getTranslation('guides.resetFailed'),
          defaultMessage: 'The progress could not be reset.',
        }),
      })
    );
  };

  if (!tours) {
    return <Page.Loading />;
  }

  return (
    <Page.Main>
      <Page.Title>{title}</Page.Title>
      <Layouts.Header
        title={title}
        subtitle={formatMessage({
          id: getTranslation('guides.subtitle'),
          defaultMessage: 'Step-by-step introductions to the content you maintain.',
        })}
      />
      <Layouts.Content>
        {tours.length === 0 ? (
          <EmptyStateLayout
            content={formatMessage({
              id: getTranslation('guides.empty'),
              defaultMessage: 'No tours are available yet.',
            })}
          />
        ) : (
          <Flex direction="column" alignItems="stretch" gap={8}>
            {groups.map(([category, grouped]) => (
              <Flex key={category} direction="column" alignItems="stretch" gap={4}>
                {category ? (
                  <Typography tag="h2" variant="beta">
                    {category}
                  </Typography>
                ) : null}
                <Grid.Root gap={4}>
                  {grouped.map((tour) => (
                    <Grid.Item key={tour.id} col={4} s={6} xs={12} alignItems="stretch">
                      <TourCard
                        tour={tour}
                        entry={progress.find(
                          (item) => item.tour === tour.id && item.tourVersion >= tour.version
                        )}
                        onStart={() => start(tour)}
                        onReset={() => reset(tour)}
                      />
                    </Grid.Item>
                  ))}
                </Grid.Root>
              </Flex>
            ))}
          </Flex>
        )}
      </Layouts.Content>
    </Page.Main>
  );
};

export default GuidesPage;
