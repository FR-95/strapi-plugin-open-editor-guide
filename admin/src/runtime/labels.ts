import { useMemo } from 'react';
import { useIntl } from 'react-intl';

import { getTranslation } from '../utils/getTranslation';
import type { TourLabels } from './engine';

/** Button and progress labels of the tour popover in the admin language. */
export const useTourLabels = (): TourLabels => {
  const { formatMessage } = useIntl();
  return useMemo(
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
};
