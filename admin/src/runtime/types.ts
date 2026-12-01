/** Contract of GET /open-editor-guide/tours and /progress, see server/src/tours/format.ts. */

export type LocalizedText = Record<string, string>;

export type StepTarget =
  | { type: 'field'; field: string }
  | { type: 'anchor'; anchor: string }
  | { type: 'selector'; selector: string }
  | { type: 'none' };

export type Placement = 'top' | 'right' | 'bottom' | 'left';

export interface TourStep {
  id: string;
  target: StepTarget;
  title: LocalizedText;
  body: LocalizedText;
  placement?: Placement;
}

export interface Tour {
  id: string;
  version: number;
  kind: 'contentType';
  contentType: string;
  title: LocalizedText;
  summary?: LocalizedText;
  category?: LocalizedText;
  position: number;
  enabled: boolean;
  autoStart: boolean;
  autoFields: boolean;
  ignoredFields: string[];
  steps: TourStep[];
  /** Added by the server for the signed-in user. */
  contentTypeInfo?: {
    kind: 'collectionType' | 'singleType';
    displayName: string;
    canCreate: boolean;
  };
}

export type ProgressStatus = 'started' | 'completed' | 'dismissed';

export interface ProgressEntry {
  tour: string;
  tourVersion: number;
  status: ProgressStatus;
  step: string | null;
  updatedAt: string;
}

/** A field of the Content Manager edit layout of the current environment. */
export interface LayoutField {
  name: string;
  label: string;
  hint?: string;
  type: string;
}

/** A step ready for driver.js: texts in the admin language, order resolved. */
export interface RuntimeStep {
  id: string;
  target: StepTarget;
  title: string;
  body?: string;
  /** Plain text from the Content Manager configuration, not Markdown. */
  plainBody?: boolean;
  placement?: Placement;
  field?: LayoutField;
}
