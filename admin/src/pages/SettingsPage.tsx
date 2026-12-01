import { EmptyStateLayout } from '@strapi/design-system';
import { Layouts, Page, useFetchClient } from '@strapi/strapi/admin';
import { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';

import { PERMISSIONS } from '../permissions';
import { PLUGIN_ID } from '../pluginId';
import { getTranslation } from '../utils/getTranslation';

interface PluginInfo {
  version: string;
}

/** Tour builder for integrators. */
const SettingsPage = () => {
  const { formatMessage } = useIntl();
  const { get } = useFetchClient();
  const [info, setInfo] = useState<PluginInfo>();

  useEffect(() => {
    get<PluginInfo>(`/${PLUGIN_ID}/info`)
      .then(({ data }) => setInfo(data))
      // Aborted on unmount; the version is informational only.
      .catch(() => undefined);
  }, [get]);

  const title = formatMessage({
    id: getTranslation('settings.title'),
    defaultMessage: 'Guided Tours',
  });

  return (
    <Page.Protect permissions={PERMISSIONS.readTours}>
      <Page.Main>
        <Page.Title>{title}</Page.Title>
        <Layouts.Header
          title={title}
          subtitle={formatMessage(
            {
              id: getTranslation('settings.subtitle'),
              defaultMessage: 'Create and maintain tours for your editors. Version {version}',
            },
            { version: info?.version ?? '…' }
          )}
        />
        <Layouts.Content>
          <EmptyStateLayout
            content={formatMessage({
              id: getTranslation('settings.empty'),
              defaultMessage: 'No tours configured yet.',
            })}
          />
        </Layouts.Content>
      </Page.Main>
    </Page.Protect>
  );
};

export default SettingsPage;
