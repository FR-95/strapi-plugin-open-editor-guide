/** A tour started from the overview page; the edit view starts it after navigation. */
const KEY = 'open-editor-guide:pending-tour';

export const setPendingTour = (tourId: string) => {
  try {
    sessionStorage.setItem(KEY, tourId);
  } catch {
    // Without session storage the editor starts the tour in the panel instead.
  }
};

/** Removes the pending tour only when it belongs to this view, right before it starts. */
export const takePendingTour = (candidates: string[]) => {
  try {
    const tourId = sessionStorage.getItem(KEY);
    if (tourId && candidates.includes(tourId)) {
      sessionStorage.removeItem(KEY);
      return tourId;
    }
  } catch {
    // Without session storage there is no pending tour.
  }
  return undefined;
};
