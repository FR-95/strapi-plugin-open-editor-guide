import type { Tour } from '../runtime/types';

/** A tour as stored in its file, edited in the builder. */
export type TourDraft = Omit<Tour, 'contentTypeInfo'> & { formatVersion: number; $schema?: string };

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
}
