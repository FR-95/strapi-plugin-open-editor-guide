import { Button } from '@strapi/design-system';
import { Play } from '@strapi/icons';
import { useState } from 'react';
import { useIntl } from 'react-intl';
import { useParams } from 'react-router-dom';

import { useGuideData } from '../api';
import { RUNNER_ATTRIBUTE } from '../runtime/anchors';
import { PopoverStyles } from '../runtime/PopoverStyles';
import { readScenario } from '../runtime/scenario';
import { useScenario, useStopTourOnLeave } from '../runtime/useScenario';
import { getTranslation } from '../utils/getTranslation';

const ListScenario = ({ contentType }: { contentType: string }) => {
  const { formatMessage } = useIntl();
  const { tours, saveProgress } = useGuideData();
  const scenario = useScenario({
    location: { view: 'list', contentType },
    tours,
    ready: tours !== undefined,
    onSave: saveProgress,
  });
  useStopTourOnLeave();

  if (!scenario.active) {
    return null;
  }
  return (
    <div {...{ [RUNNER_ATTRIBUTE]: '' }}>
      <PopoverStyles />
      {scenario.paused ? (
        <Button variant="secondary" startIcon={<Play />} onClick={scenario.resume}>
          {formatMessage({ id: getTranslation('panel.resume'), defaultMessage: 'Continue tour' })}
        </Button>
      ) : null}
    </div>
  );
};

/** Runs segments of use case tours in the list view; loads nothing without a running one. */
export const ListGuide = () => {
  const { slug } = useParams<{ slug: string }>();
  const [present] = useState(() => readScenario() !== undefined);
  return slug && present ? <ListScenario key={slug} contentType={slug} /> : null;
};
