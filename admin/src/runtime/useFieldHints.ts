import { useCallback, useEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';

import { getTranslation } from '../utils/getTranslation';
import { dismissedHints, visibleHints } from './hintEntries';
import { hintTargetExists, showHints } from './hints';
import type { HintsFile, LayoutField, ProgressEntry } from './types';

const START_TIMEOUT = 1500;
const START_INTERVAL = 100;

interface FieldHintOptions {
  files: HintsFile[];
  /** Undefined while the layout loads. */
  layout: LayoutField[] | undefined;
  progress: ProgressEntry[];
  /** Left out for a preview from the builder, which stores nothing. */
  onDismiss?: (file: HintsFile, dismissed: string[]) => void;
  onRestore?: (file: HintsFile) => Promise<void>;
}

/** Shows the hints of the edit view once its form is there (ADR 0010). */
export const useFieldHints = ({
  files,
  layout,
  progress,
  onDismiss,
  onRestore,
}: FieldHintOptions) => {
  const { formatMessage, locale } = useIntl();
  const [round, setRound] = useState(0);
  // Dismissing changes the progress but must not rebuild the beacons that are still there.
  const latest = useRef({ progress, onDismiss });
  useEffect(() => {
    latest.current = { progress, onDismiss };
  }, [progress, onDismiss]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new round shows restored hints again
  useEffect(() => {
    if (!layout || files.length === 0) {
      return;
    }
    const entries = visibleHints(files, latest.current.progress, locale, layout, (name) =>
      formatMessage({ id: getTranslation('hints.label'), defaultMessage: 'Hint: {name}' }, { name })
    );
    if (entries.length === 0) {
      return;
    }
    const buttonText = formatMessage({
      id: getTranslation('hints.gotIt'),
      defaultMessage: 'Got it',
    });
    let remove: (() => void) | undefined;
    const since = Date.now();
    const start = () => {
      remove = showHints(entries, buttonText, (hint) => {
        const file = files.find((candidate) => candidate.id === hint.file);
        if (file) {
          const before = dismissedHints(file, latest.current.progress);
          latest.current.onDismiss?.(file, [...new Set([...before, hint.id])]);
        }
      });
    };
    // The form can render after the layout is known; hints need their elements.
    const timer = window.setInterval(() => {
      if (entries.some(hintTargetExists) || Date.now() - since >= START_TIMEOUT) {
        window.clearInterval(timer);
        start();
      }
    }, START_INTERVAL);
    return () => {
      window.clearInterval(timer);
      remove?.();
    };
  }, [files, layout, locale, formatMessage, round]);

  const dismissed = files.reduce(
    (count, file) =>
      count +
      dismissedHints(file, progress).filter((id) => file.hints.some((hint) => hint.id === id))
        .length,
    0
  );

  const restore = useCallback(async () => {
    if (onRestore) {
      await Promise.all(files.map(onRestore));
    }
    setRound((value) => value + 1);
  }, [files, onRestore]);

  return {
    count: files.reduce((count, file) => count + file.hints.length, 0),
    dismissed,
    restore,
  };
};
