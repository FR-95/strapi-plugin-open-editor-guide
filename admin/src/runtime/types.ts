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

/** Where a step of a scenario tour runs. */
export interface StepLocation {
  view: 'edit' | 'list';
  contentType: string;
}

export interface ScenarioStep extends TourStep {
  location: StepLocation;
}

export interface ContentTypeInfo {
  kind: 'collectionType' | 'singleType';
  displayName: string;
  canCreate: boolean;
}

interface TourBase {
  id: string;
  version: number;
  title: LocalizedText;
  summary?: LocalizedText;
  category?: LocalizedText;
  position: number;
  enabled: boolean;
  roles?: string[];
  /** Added by the server for the signed-in user: each content type the tour points to. */
  contentTypes?: Record<string, ContentTypeInfo>;
}

export interface ContentTypeTour extends TourBase {
  kind: 'contentType';
  contentType: string;
  autoStart: boolean;
  autoFields: boolean;
  ignoredFields: string[];
  steps: TourStep[];
}

export interface ScenarioTour extends TourBase {
  kind: 'scenario';
  steps: ScenarioStep[];
}

export type Tour = ContentTypeTour | ScenarioTour;

/** A hint sits at an element of the edit view (ADR 0010). */
export type HintTarget = Exclude<StepTarget, { type: 'none' }>;

export interface Hint {
  id: string;
  target: HintTarget;
  title?: LocalizedText;
  body: LocalizedText;
  placement?: Placement;
}

export interface HintsFile {
  kind: 'hints';
  id: string;
  version: number;
  contentType: string;
  enabled: boolean;
  roles?: string[];
  hints: Hint[];
  contentTypes?: Record<string, ContentTypeInfo>;
}

/** Every kind of file in the tours folder. */
export type TourFile = Tour | HintsFile;

export type ProgressStatus = 'started' | 'completed' | 'dismissed';

export interface ProgressEntry {
  tour: string;
  tourVersion: number;
  status: ProgressStatus;
  step: string | null;
  /** Dismissed hints of a hints file. */
  dismissed?: string[];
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
  /** Progress text of this step, when steps are numbered across several views. */
  progress?: string;
  /** Label of the last button when the tour goes on in another view. */
  doneLabel?: string;
}
