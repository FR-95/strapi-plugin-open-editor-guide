/**
 * The only module that uses unstable Strapi admin APIs (AGENTS.md). The weekly compatibility
 * workflow runs the end-to-end tests against the oldest supported and the newest Strapi release.
 */
import { unstable_useDocumentLayout } from '@strapi/strapi/admin';
import { useMemo } from 'react';

import type { LayoutField } from '../runtime/types';

/** Visible fields of the edit view in layout order, with the labels of this environment. */
export const useEditLayoutFields = (model: string): LayoutField[] | undefined => {
  const { edit, isLoading } = unstable_useDocumentLayout(model);
  return useMemo(
    () =>
      isLoading
        ? undefined
        : edit.layout
            .flat(2)
            .filter((field) => field.visible !== false)
            .map(({ name, label, hint, type }) => ({ name, label, hint, type })),
    [edit, isLoading]
  );
};
