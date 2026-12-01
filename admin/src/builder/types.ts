import type { ContentTypeTour, HintsFile, ScenarioTour } from '../runtime/types';

/** A tour as stored in its file, edited in the builder. */
interface FileFields {
  formatVersion: number;
  $schema?: string;
}

export type ContentTypeDraft = Omit<ContentTypeTour, 'contentTypes'> & FileFields;
export type ScenarioDraft = Omit<ScenarioTour, 'contentTypes'> & FileFields;
export type HintsDraft = Omit<HintsFile, 'contentTypes'> & FileFields;
export type TourDraft = ContentTypeDraft | ScenarioDraft | HintsDraft;

export interface TourProblem {
  file: string;
  severity: 'error' | 'warning';
  message: string;
}

/** Response of GET /open-editor-guide/builder/tours. */
export interface BuilderOverview {
  editable: boolean;
  folder: string;
  tours: TourDraft[];
  problems: TourProblem[];
}

export interface SchemaAttribute {
  name: string;
  type: string;
  component?: string;
  components?: string[];
}

/** Response of GET /open-editor-guide/builder/schema. */
export interface BuilderSchema {
  contentTypes: Array<{
    uid: string;
    kind: 'collectionType' | 'singleType';
    displayName: string;
    attributes: SchemaAttribute[];
  }>;
  components: Record<string, { uid: string; displayName: string; attributes: SchemaAttribute[] }>;
  /** Admin roles that tours can be limited to. */
  roles: Array<{ code: string; name: string }>;
}
