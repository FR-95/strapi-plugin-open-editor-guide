import { EmptyStateLayout } from '@strapi/design-system';
import { Layouts, Page } from '@strapi/strapi/admin';
import { useIntl } from 'react-intl';

import { getTranslation } from '../utils/getTranslation';

/** Overview for editors: lists the tours they can start. */
const GuidesPage = () => {
  const { formatMessage } = useIntl();
  const title = formatMessage({
    id: getTranslation('guides.title'),
    defaultMessage: 'Guided Tours',
  });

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
        <EmptyStateLayout
          content={formatMessage({
            id: getTranslation('guides.empty'),
            defaultMessage: 'No tours are available yet.',
          })}
        />
      </Layouts.Content>
    </Page.Main>
  );
};

export default GuidesPage;
