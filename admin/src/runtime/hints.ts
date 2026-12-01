import 'driver.js/dist/hints.css';
import { hints as createHints, type DriverHint } from 'driver.js/hints';

import { findTarget } from './anchors';
import { POPOVER_CLASS, renderContent } from './engine';
import type { RuntimeHint } from './hintEntries';
import type { RuntimeStep } from './types';

export const BEACON_CLASS = 'open-editor-guide-hint';

const asStep = (hint: RuntimeHint): RuntimeStep => ({
  id: hint.id,
  target: hint.target,
  title: hint.title,
  body: hint.body,
  field: hint.field,
});

const elementOf = (hint: RuntimeHint) => findTarget(asStep(hint));

export const hintTargetExists = (hint: RuntimeHint) => elementOf(hint) !== undefined;

/** The beacon class of one hint; keys only contain lowercase letters, digits, hyphens and ":". */
const beaconClass = (hint: RuntimeHint) => `${BEACON_CLASS}-${hint.key.replace(':', '--')}`;

/**
 * Shows a beacon at each hint target (ADR 0010). driver.js only gets empty texts; the plugin
 * fills the popover with DOM nodes and names the beacons. Strapi re-renders the form, so the
 * beacons follow when a target element is replaced. Returns a function that removes them.
 */
export const showHints = (
  entries: RuntimeHint[],
  buttonText: string,
  onDismiss: (hint: RuntimeHint) => void
) => {
  let current = entries;
  let attached = new Map<string, Element | undefined>();
  const instance = createHints({ buttonText, popoverClass: POPOVER_CLASS });

  const toDriver = (hint: RuntimeHint): DriverHint => ({
    id: hint.key,
    element: () => elementOf(hint) as Element,
    beacon: { className: `${BEACON_CLASS} ${beaconClass(hint)}` },
    popover: {
      title: '',
      description: '',
      side: hint.placement,
      onPopoverRender: (popover) => renderContent(popover, hint),
    },
    onDismiss: () => {
      current = current.filter((candidate) => candidate.key !== hint.key);
      onDismiss(hint);
    },
  });

  const apply = () => {
    attached = new Map(current.map((hint) => [hint.key, elementOf(hint)]));
    instance.setHints(current.filter((hint) => attached.get(hint.key)).map(toDriver));
    for (const hint of current) {
      for (const beacon of document.querySelectorAll(`.${beaconClass(hint)}`)) {
        beacon.setAttribute('aria-label', hint.label);
      }
    }
  };

  let frame: number | undefined;
  const observer = new MutationObserver(() => {
    if (frame !== undefined) {
      return;
    }
    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      const moved = current.some((hint) => elementOf(hint) !== attached.get(hint.key));
      if (moved) {
        apply();
      } else {
        instance.refresh();
      }
    });
  });

  instance.show();
  apply();
  observer.observe(document.querySelector('main') ?? document.body, {
    childList: true,
    subtree: true,
  });

  return () => {
    observer.disconnect();
    if (frame !== undefined) {
      window.cancelAnimationFrame(frame);
    }
    instance.hide();
  };
};
