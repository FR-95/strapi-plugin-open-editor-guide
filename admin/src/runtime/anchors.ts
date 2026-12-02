import type { RuntimeStep } from './types';

export const PANEL_ATTRIBUTE = 'data-open-editor-guide-panel';
/** Marks every place that runs tours: the Guide panel and the list view component. */
export const RUNNER_ATTRIBUTE = 'data-open-editor-guide-runner';

/** Named parts of the admin panel that tours can point to (target type "anchor"). */
const UI_ANCHORS: Record<string, (root: Document) => Element | null | undefined> = {
  // The locale switcher keeps this English aria-label in translated admin panels (Strapi 5.62+).
  'cm.locale': (root) => root.querySelector('main [role="combobox"][aria-label="Locales"]'),
  'cm.entryActions': (root) => root.querySelector('main button[type="submit"]')?.closest('aside'),
  'guide.panel': (root) => root.querySelector(`[${PANEL_ATTRIBUTE}]`),
  // List view: the new entry link and the table; both independent of the admin language.
  'cm.list.create': (root) => root.querySelector('main a[href*="/create"]'),
  'cm.list.table': (root) => root.querySelector('main table'),
};

export const UI_ANCHOR_NAMES = Object.keys(UI_ANCHORS);

const CONTROLS = 'input, textarea, select, button, [role="combobox"], [contenteditable="true"]';

/** Labels can carry a required marker or, for relations, a count: "category (1)". */
const normalizeLabel = (text: string) =>
  text
    .replace(/\s*\(\d+\)\s*$/, '')
    .replace(/\s*\*\s*$/, '')
    .trim()
    .toLowerCase();

const climb = (start: Element, stop: Element, accept: (node: Element) => boolean) => {
  for (let node = start.parentElement; node && node !== stop; node = node.parentElement) {
    if (accept(node)) {
      return node;
    }
  }
  return undefined;
};

/** Inputs, textareas, comboboxes and relations carry the attribute path as name. */
const findByName = (main: Element, name: string) => {
  const control = main.querySelector(`[name="${CSS.escape(name)}"]`);
  if (!control) {
    return undefined;
  }
  return climb(control, main, (node) => node.querySelector('label') !== null) ?? control;
};

/**
 * The first element with a control can be the header row of a media field, above its assets.
 * The field reaches as far as ancestors in the same column without another label.
 */
const widen = (start: Element, main: Element) => {
  const labels = (node: Element) => node.querySelectorAll('label').length;
  const width = (node: Element) => Math.round(node.getBoundingClientRect().width);
  let field = start;
  for (
    let parent = field.parentElement;
    parent && parent !== main && labels(parent) === labels(field) && width(parent) === width(field);
    parent = parent.parentElement
  ) {
    field = parent;
  }
  return field;
};

/** Media fields and filled dynamic zones have no named control, only a label or heading. */
const findByLabel = (main: Element, label: string) => {
  const wanted = normalizeLabel(label);
  const heading = [...main.querySelectorAll('label, span, p')].find(
    (element) =>
      (element.tagName === 'LABEL' || element.children.length === 0) &&
      normalizeLabel(element.textContent ?? '') === wanted
  );
  if (!heading) {
    return undefined;
  }
  const hasOwnControl = (node: Element) =>
    [...node.querySelectorAll(CONTROLS)].some((control) => !heading.contains(control));
  const header = climb(heading, main, hasOwnControl);
  return header ? widen(header, main) : heading;
};

/** An empty dynamic zone shows only its "Add a component to <label>" button. */
const findAddButton = (main: Element, label: string) => {
  const wanted = label.toLowerCase();
  return [...main.querySelectorAll('button')].find((button) =>
    (button.textContent ?? '')
      .toLowerCase()
      .split(/[^\p{L}\p{N}_-]+/u)
      .includes(wanted)
  );
};

export const findTarget = (step: RuntimeStep, root: Document = document): Element | undefined => {
  const { target } = step;
  switch (target.type) {
    case 'none':
      return undefined;
    case 'anchor':
      return UI_ANCHORS[target.anchor]?.(root) ?? undefined;
    case 'selector':
      try {
        return root.querySelector(target.selector) ?? undefined;
      } catch {
        return undefined;
      }
    case 'field': {
      const main = root.querySelector('main');
      if (!main) {
        return undefined;
      }
      const label = step.field?.label || target.field.split('.').at(-1) || target.field;
      return (
        findByName(main, target.field) ??
        findByLabel(main, label) ??
        (step.field?.type === 'dynamiczone' ? findAddButton(main, label) : undefined)
      );
    }
  }
};
