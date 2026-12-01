import type { ContentTypeTour, HintsFile, TourFile } from './types';

/** A tour started from the overview page; the edit view starts it after navigation. */
const PENDING_KEY = 'open-editor-guide:pending-tour';
/** An unsaved tour or hints file from the builder, shown once in the edit view without saving progress. */
const PREVIEW_KEY = 'open-editor-guide:preview-tour';

export const setPendingTour = (tourId: string) => {
  try {
    sessionStorage.setItem(PENDING_KEY, tourId);
  } catch {
    // Without session storage the editor starts the tour in the panel instead.
  }
};

/** Removes the pending tour only when it belongs to this view, right before it starts. */
export const takePendingTour = (candidates: string[]) => {
  try {
    const tourId = sessionStorage.getItem(PENDING_KEY);
    if (tourId && candidates.includes(tourId)) {
      sessionStorage.removeItem(PENDING_KEY);
      return tourId;
    }
  } catch {
    // Without session storage there is no pending tour.
  }
  return undefined;
};

export const setPreviewTour = (tour: TourFile) => {
  try {
    sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(tour));
  } catch {
    // Without session storage there is no preview.
  }
};

/** The preview for this content type, if any; read during render, so it does not remove it. */
export const peekPreviewTour = (contentType: string): ContentTypeTour | HintsFile | undefined => {
  try {
    const stored = sessionStorage.getItem(PREVIEW_KEY);
    const tour = stored ? (JSON.parse(stored) as TourFile) : undefined;
    return tour && tour.kind !== 'scenario' && tour.contentType === contentType ? tour : undefined;
  } catch {
    return undefined;
  }
};

export const clearPreviewTour = () => {
  try {
    sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    // Nothing to clear without session storage.
  }
};
