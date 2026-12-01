import { Alert, Button, EmptyStateLayout, Flex, Loader, Typography } from '@strapi/design-system';
import { Information, Plus } from '@strapi/icons';
import { Layouts, Page, useFetchClient, useRBAC } from '@strapi/strapi/admin';
import { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import { useSearchParams } from 'react-router-dom';

import { useBuilderData, waitForRestart } from '../builder/api';
import { builderAnchor, builderTourSteps } from '../builder/builderTour';
import { MessageLines } from '../builder/MessageLines';
import { TourEditor } from '../builder/TourEditor';
import { TourTable } from '../builder/TourTable';
import type { TourDraft } from '../builder/types';
import { PERMISSIONS } from '../permissions';
import { PLUGIN_ID } from '../pluginId';
import { runTour, stopTour } from '../runtime/engine';
import { useTourLabels } from '../runtime/labels';
import { PopoverStyles } from '../runtime/PopoverStyles';
import { getTranslation } from '../utils/getTranslation';

const usePluginVersion = () => {
  const { get } = useFetchClient();
  const [version, setVersion] = useState<string>();
  useEffect(() => {
    get<{ version: string }>(`/${PLUGIN_ID}/info`)
      .then(({ data }) => setVersion(data.version))
      // Aborted on unmount; the version is informational only.
      .catch(() => undefined);
  }, [get]);
  return version;
};

/** Tour builder: ?tour=<id> edits a tour, ?new creates one, otherwise the list. */
const Builder = () => {
  const { formatMessage } = useIntl();
  const t = (id: string, defaultMessage: string, values?: Record<string, string>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);
  const [searchParams, setSearchParams] = useSearchParams();
  const { overview, schema, failed, reload, setOverview } = useBuilderData();
  const { allowedActions, isLoading: permissionsLoading } = useRBAC([
    ...PERMISSIONS.createTours,
    ...PERMISSIONS.updateTours,
    ...PERMISSIONS.deleteTours,
  ]);
  const version = usePluginVersion();
  const labels = useTourLabels();
  const [restarting, setRestarting] = useState(false);
  useEffect(() => () => stopTour(), []);

  if (failed) {
    return <Page.Error />;
  }
  if (!overview || !schema || permissionsLoading) {
    return <Page.Loading />;
  }

  const permissions = {
    canCreate: allowedActions.canCreate === true,
    canUpdate: allowedActions.canUpdate === true,
    canDelete: allowedActions.canDelete === true,
  };
  const title = t('settings.title', 'Guided Tours');
  const selected = searchParams.get('tour') ?? undefined;
  const creating = searchParams.has('new');
  const show = (id?: string) => setSearchParams(id ? { tour: id } : {});
  const reloadAfterRestart = () => {
    setRestarting(true);
    void waitForRestart()
      .then(reload)
      .finally(() => setRestarting(false));
  };

  if (restarting) {
    const message = t('builder.restarting', 'Strapi restarts to load the change …');
    return (
      <Page.Main>
        <Page.Title>{title}</Page.Title>
        <Layouts.Content>
          <Flex direction="column" alignItems="center" gap={4} paddingTop={10}>
            <Loader>{message}</Loader>
            <Typography>{message}</Typography>
          </Flex>
        </Layouts.Content>
      </Page.Main>
    );
  }

  if (selected || creating) {
    return (
      <Page.Main>
        <Page.Title>{title}</Page.Title>
        <TourEditor
          key={selected ?? 'new'}
          tourId={selected}
          overview={overview}
          schema={schema}
          permissions={permissions}
          onBack={() => show()}
          onSaved={(tour: TourDraft) => {
            setOverview({
              ...overview,
              tours: [...overview.tours.filter((item) => item.id !== tour.id), tour],
            });
            show(tour.id);
            reloadAfterRestart();
          }}
          onDeleted={(id: string) => {
            setOverview({ ...overview, tours: overview.tours.filter((item) => item.id !== id) });
            show();
            reloadAfterRestart();
          }}
        />
      </Page.Main>
    );
  }

  const canCreate = overview.editable && permissions.canCreate;
  const createButton = canCreate ? (
    <Button
      startIcon={<Plus />}
      onClick={() => setSearchParams({ new: '' })}
      {...builderAnchor('builder.new')}
    >
      {t('builder.new', 'New tour')}
    </Button>
  ) : undefined;
  const startBuilderTour = () =>
    runTour(
      builderTourSteps(t, {
        folder: overview.folder,
        canCreate,
        hasTours: overview.tours.length > 0,
      }),
      labels,
      () => undefined
    );

  return (
    <Page.Main>
      <Page.Title>{title}</Page.Title>
      <Layouts.Header
        title={title}
        subtitle={t(
          'settings.subtitle',
          'Create and maintain tours for your editors. Version {version}',
          {
            version: version ?? '…',
          }
        )}
        primaryAction={createButton}
        secondaryAction={
          <Button
            variant="tertiary"
            startIcon={<Information />}
            onClick={startBuilderTour}
            {...builderAnchor('builder.help')}
          >
            {t('builderTour.start', 'How tours work')}
          </Button>
        }
      />
      <Layouts.Content>
        <PopoverStyles />
        <Flex direction="column" alignItems="stretch" gap={6}>
          <div {...builderAnchor('builder.mode')}>
            <Alert
              closeLabel={t('builder.close', 'Close')}
              title={
                overview.editable
                  ? t('builder.editable.title', 'Development mode')
                  : t('builder.readOnly.title', 'Read only')
              }
            >
              {overview.editable
                ? t(
                    'builder.editable',
                    'Changes are saved as files in {folder}. Strapi restarts briefly after each save. Commit the files with your code.',
                    { folder: overview.folder }
                  )
                : t(
                    'builder.readOnly',
                    'Tours are edited in development mode and deployed with the code. Here you can view and preview them.'
                  )}
            </Alert>
          </div>
          {overview.problems.length > 0 ? (
            <Alert
              variant={
                overview.problems.some((problem) => problem.severity === 'error')
                  ? 'danger'
                  : 'warning'
              }
              closeLabel={t('builder.close', 'Close')}
              title={t('builder.problems.title', 'Problems in tour files')}
            >
              <MessageLines
                messages={overview.problems.map((problem) => `${problem.file}: ${problem.message}`)}
              />
            </Alert>
          ) : null}
          {overview.tours.length > 0 ? (
            <div {...builderAnchor('builder.list')}>
              <TourTable overview={overview} schema={schema} onOpen={show} />
            </div>
          ) : (
            <EmptyStateLayout
              content={t('settings.empty', 'No tours configured yet.')}
              action={createButton}
            />
          )}
        </Flex>
      </Layouts.Content>
    </Page.Main>
  );
};

const SettingsPage = () => (
  <Page.Protect permissions={PERMISSIONS.readTours}>
    <Builder />
  </Page.Protect>
);

export default SettingsPage;
