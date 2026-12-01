import { localize } from './text';
import type { HintsFile, HintTarget, LayoutField, Placement, ProgressEntry } from './types';

/** A hint ready for driver.js: texts in the admin language. */
export interface RuntimeHint {
  /** Unique across files: the file ID and the hint ID. */
  key: string;
  file: string;
  id: string;
  target: HintTarget;
  title: string;
  body: string;
  placement?: Placement;
  field?: LayoutField;
  /** Accessible name of the beacon. */
  label: string;
}

/** Hints of a file this user has not dismissed in the current version of the file. */
export const dismissedHints = (file: HintsFile, progress: ProgressEntry[]) => {
  const entry = progress.find((candidate) => candidate.tour === file.id);
  return entry && entry.tourVersion >= file.version ? (entry.dismissed ?? []) : [];
};

export const visibleHints = (
  files: HintsFile[],
  progress: ProgressEntry[],
  locale: string,
  layout: LayoutField[] | undefined,
  labelOf: (name: string) => string
): RuntimeHint[] =>
  files.flatMap((file) => {
    const dismissed = dismissedHints(file, progress);
    return file.hints
      .filter((hint) => !dismissed.includes(hint.id))
      .map((hint) => {
        const fieldName = hint.target.type === 'field' ? hint.target.field : undefined;
        const field = fieldName
          ? layout?.find((candidate) => candidate.name === fieldName)
          : undefined;
        const title = localize(hint.title, locale) ?? '';
        return {
          key: `${file.id}:${hint.id}`,
          file: file.id,
          id: hint.id,
          target: hint.target,
          title,
          body: localize(hint.body, locale) ?? '',
          placement: hint.placement,
          field,
          label: labelOf(title || field?.label || fieldName || hint.id),
        };
      });
  });
