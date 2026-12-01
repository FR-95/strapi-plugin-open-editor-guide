import { type Driver, type DriveStep, driver, type PopoverDOM } from 'driver.js';

import { findTarget } from './anchors';
import { renderMarkdown, renderPlainText } from './markdown';
import type { RuntimeStep } from './types';

export const POPOVER_CLASS = 'open-editor-guide-popover';

export interface TourLabels {
  next: string;
  previous: string;
  done: string;
  close: string;
  /** Uses driver.js placeholders: "{{current}} of {{total}}". */
  progress: string;
}

export interface TourResult {
  status: 'completed' | 'dismissed';
  step?: string;
  /** Ended by the plugin, for example because the editor left the view, not by the editor. */
  stopped: boolean;
}

let active: Driver | undefined;
/** A tour that waits for its view; stopping or replacing it ends it without a result. */
let waiting: number | undefined;

const cancelWaiting = () => {
  window.clearInterval(waiting);
  waiting = undefined;
};

export const isTourActive = () => waiting !== undefined || active?.isActive() === true;

export const stopTour = () => {
  cancelWaiting();
  active?.destroy();
};

const START_TIMEOUT = 1500;
const START_INTERVAL = 100;

/**
 * driver.js offers Next only if the element of a later step exists when a popover opens, and it
 * checks again for each popover. The Content Manager can render the form after the plugin is
 * ready, so a tour starts once a later target is there, or after a short time if the view shows
 * none of them.
 */
const whenTargetsPresent = (steps: RuntimeStep[], start: () => void) => {
  const later = steps.slice(1);
  const present = () =>
    later.length === 0 ||
    later.some((step) => step.target.type === 'none' || findTarget(step) !== undefined);
  if (present()) {
    start();
    return;
  }
  const since = Date.now();
  waiting = window.setInterval(() => {
    if (present() || Date.now() - since >= START_TIMEOUT) {
      cancelWaiting();
      start();
    }
  }, START_INTERVAL);
};

/** Strapi re-renders the form between steps; resolve again, keep the last element while it is attached. */
const elementOf = (step: RuntimeStep) => {
  let last: Element | undefined;
  return () => {
    const found = findTarget(step);
    if (found) {
      last = found;
    }
    return (found ?? (last?.isConnected ? last : undefined)) as Element;
  };
};

/** Fills the popover with DOM nodes; driver.js only ever receives empty texts (ADR 0004, 0007). */
export const renderContent = (
  popover: PopoverDOM,
  step: Pick<RuntimeStep, 'title' | 'body' | 'plainBody'>
) => {
  popover.title.textContent = step.title;
  popover.title.style.display = step.title ? '' : 'none';
  if (step.body) {
    popover.description.replaceChildren(
      step.plainBody ? renderPlainText(step.body) : renderMarkdown(step.body)
    );
    popover.description.style.display = '';
  } else {
    popover.description.replaceChildren();
    popover.description.style.display = 'none';
  }
};

export const runTour = (
  steps: RuntimeStep[],
  labels: TourLabels,
  onFinish: (result: TourResult) => void
) => {
  stopTour();
  whenTargetsPresent(steps, () => drive(steps, labels, onFinish));
};

const drive = (
  steps: RuntimeStep[],
  labels: TourLabels,
  onFinish: (result: TourResult) => void
) => {
  const driveSteps: DriveStep[] = steps.map((step, index) => ({
    element: step.target.type === 'none' ? undefined : elementOf(step),
    data: { id: step.id },
    popover: {
      title: '',
      description: '',
      side: step.placement,
      showButtons: index === 0 ? ['next', 'close'] : ['next', 'previous', 'close'],
      ...(step.progress ? { progressText: step.progress } : {}),
      ...(step.doneLabel ? { doneBtnText: step.doneLabel } : {}),
      onPopoverRender: (popover) => renderContent(popover, step),
    },
  }));

  const instance = driver({
    steps: driveSteps,
    showProgress: true,
    progressText: labels.progress,
    nextBtnText: labels.next,
    prevBtnText: labels.previous,
    doneBtnText: labels.done,
    closeBtnLabel: labels.close,
    popoverClass: POPOVER_CLASS,
    overlayClickBehavior: 'none',
    stagePadding: 8,
    stageRadius: 4,
    skipMissingElement: true,
    waitForElement: 3000,
    onDestroyed: (_element, step, { reason }) => {
      if (active === instance) {
        active = undefined;
      }
      const stopped = reason === 'api' || reason === 'replaced';
      onFinish(
        reason === 'done'
          ? { status: 'completed', stopped }
          : { status: 'dismissed', step: step?.data?.id as string | undefined, stopped }
      );
    },
  });
  active = instance;
  instance.drive();
};
