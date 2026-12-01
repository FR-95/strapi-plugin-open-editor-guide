import type { RuntimeStep } from '../runtime/types';

/** Marks parts of the builder page that the built-in tour points to. */
export const BUILDER_ANCHOR = 'data-open-editor-guide-anchor';

export const builderAnchor = (name: string) => ({ [BUILDER_ANCHOR]: name });

const at = (name: string) => ({
  type: 'selector' as const,
  selector: `[${BUILDER_ANCHOR}="${name}"]`,
});

type Translate = (id: string, defaultMessage: string, values?: Record<string, string>) => string;

interface BuilderTourOptions {
  folder: string;
  /** Only steps whose element is on the page, so the tour never waits for a missing one. */
  canCreate: boolean;
  hasTours: boolean;
}

/** The built-in tour of the builder; its texts are plugin translations, not a tour file. */
export const builderTourSteps = (
  t: Translate,
  { folder, canCreate, hasTours }: BuilderTourOptions
): RuntimeStep[] => {
  const step = (id: string, target: RuntimeStep['target'], title: string, body: string) => ({
    id,
    target,
    title: t(`builderTour.${id}.title`, title),
    body: t(`builderTour.${id}.body`, body, { folder }),
  });
  return [
    step(
      'intro',
      { type: 'none' },
      'Building tours',
      'A tour guides editors step by step through the fields of a content type. This short tour shows how to create one.'
    ),
    step(
      'files',
      at('builder.mode'),
      'Tours are code',
      'Each tour is a file in `{folder}`. You change tours in development mode and deploy them with your code, like content types. In production this page is read-only.'
    ),
    ...(canCreate
      ? [
          step(
            'new',
            at('builder.new'),
            'Create a tour',
            'Choose the content type, give the tour a title and add steps. Fields without an own step are explained automatically with their label and description from the Content Manager.'
          ),
        ]
      : []),
    ...(hasTours
      ? [
          step(
            'list',
            at('builder.list'),
            'Your tours',
            'Open a tour to change it. **Preview** shows it in the edit view, even before you save.'
          ),
        ]
      : []),
    step(
      'code',
      { type: 'none' },
      'Writing tour files by hand',
      'You can also write tour files in your code editor. With `"$schema"` pointing to `tour.schema.json` of the plugin package, the editor completes and checks them. Strapi reports invalid files and missing fields when it starts.'
    ),
    step(
      'again',
      at('builder.help'),
      'Any time again',
      'You can start this tour here whenever you need it.'
    ),
  ];
};
