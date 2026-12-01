import { Table, Tbody, Td, TextButton, Th, Thead, Tr, Typography } from '@strapi/design-system';
import { useIntl } from 'react-intl';

import { localize } from '../runtime/text';
import { getTranslation } from '../utils/getTranslation';
import type { BuilderOverview, BuilderSchema, TourDraft } from './types';

interface TourTableProps {
  overview: BuilderOverview;
  schema: BuilderSchema;
  onOpen: (id: string) => void;
}

export const TourTable = ({ overview, schema, onOpen }: TourTableProps) => {
  const { formatMessage, locale } = useIntl();
  const t = (id: string, defaultMessage: string, values?: Record<string, number>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);
  const displayNameOf = (uid: string) =>
    schema.contentTypes.find((model) => model.uid === uid)?.displayName ?? uid;
  /** A scenario lists the types of its locations; the other kinds name their type. */
  const contentTypesOf = (tour: TourDraft) =>
    tour.kind === 'scenario'
      ? [...new Set(tour.steps.map((step) => displayNameOf(step.location.contentType)))].join(', ')
      : displayNameOf(tour.contentType);
  const nameOf = (tour: TourDraft) =>
    tour.kind === 'hints'
      ? t('builder.kind.hints', 'Field hints')
      : (localize(tour.title, locale) ?? tour.id);
  const countOf = (tour: TourDraft) =>
    tour.kind === 'hints'
      ? t('builder.table.hintCount', '{count, plural, one {# hint} other {# hints}}', {
          count: tour.hints.length,
        })
      : String(tour.steps.length);
  const headers = [
    t('builder.table.tour', 'Tour'),
    t('builder.table.contentType', 'Content type'),
    t('builder.table.steps', 'Own steps'),
    t('builder.table.autoStart', 'Auto-start'),
    t('builder.table.status', 'Status'),
    t('builder.table.file', 'File'),
  ];

  return (
    <Table colCount={headers.length} rowCount={overview.tours.length + 1}>
      <Thead>
        <Tr>
          {headers.map((header) => (
            <Th key={header}>
              <Typography variant="sigma" textColor="neutral600">
                {header}
              </Typography>
            </Th>
          ))}
        </Tr>
      </Thead>
      <Tbody>
        {overview.tours.map((tour) => (
          <Tr key={tour.id} onClick={() => onOpen(tour.id)} style={{ cursor: 'pointer' }}>
            <Td>
              <TextButton onClick={() => onOpen(tour.id)}>{nameOf(tour)}</TextButton>
            </Td>
            <Td>
              <Typography textColor="neutral800">{contentTypesOf(tour)}</Typography>
            </Td>
            <Td>
              <Typography textColor="neutral800">{countOf(tour)}</Typography>
            </Td>
            <Td>
              <Typography textColor="neutral800">
                {tour.kind === 'contentType' && tour.autoStart
                  ? t('builder.yes', 'Yes')
                  : t('builder.no', 'No')}
              </Typography>
            </Td>
            <Td>
              <Typography textColor={tour.enabled ? 'success600' : 'neutral600'}>
                {tour.enabled
                  ? t('builder.status.enabled', 'Visible')
                  : t('builder.status.disabled', 'Hidden')}
              </Typography>
            </Td>
            <Td>
              <Typography textColor="neutral600">{`${tour.id}.json`}</Typography>
            </Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
};
