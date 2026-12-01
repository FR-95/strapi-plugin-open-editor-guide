import 'driver.js/dist/driver.css';
import { createGlobalStyle } from 'styled-components';

import { POPOVER_CLASS } from './engine';
import { BEACON_CLASS } from './hints';

interface Theme {
  colors: Record<string, string>;
  shadows: Record<string, string>;
  borderRadius: string;
}

const pick = (select: (theme: Theme) => string) => (props: object) =>
  select((props as { theme: Theme }).theme);

const color = (name: string) => pick((theme) => theme.colors[name]);

/** Overrides of driver.css with the colors of the current Strapi theme (light or dark). */
export const PopoverStyles = createGlobalStyle`
  .driver-hint.${BEACON_CLASS} {
    --driver-hint-color: ${color('primary600')};
  }

  .driver-popover.${POPOVER_CLASS} {
    min-width: 280px;
    max-width: 380px;
    padding: 20px 24px 16px;
    font-family: inherit;
    color: ${color('neutral800')};
    background-color: ${color('neutral0')};
    border: 1px solid ${color('neutral150')};
    border-radius: ${pick((theme) => theme.borderRadius)};
    box-shadow: ${pick((theme) => theme.shadows.popupShadow)};
  }

  .${POPOVER_CLASS} .driver-popover-title {
    font-family: inherit;
    font-size: 1.6rem;
    font-weight: 600;
    line-height: 1.5;
    color: ${color('neutral800')};
  }

  .${POPOVER_CLASS} .driver-popover-description {
    margin-top: 8px;
    font-family: inherit;
    font-size: 1.4rem;
    line-height: 1.5;
    color: ${color('neutral700')};
  }

  .${POPOVER_CLASS} .driver-popover-description p,
  .${POPOVER_CLASS} .driver-popover-description ul,
  .${POPOVER_CLASS} .driver-popover-description ol {
    margin: 0 0 8px;
  }

  .${POPOVER_CLASS} .driver-popover-description > :last-child {
    margin-bottom: 0;
  }

  .${POPOVER_CLASS} .driver-popover-description ul,
  .${POPOVER_CLASS} .driver-popover-description ol {
    padding-left: 20px;
  }

  .${POPOVER_CLASS} .driver-popover-description ul {
    list-style: disc;
  }

  .${POPOVER_CLASS} .driver-popover-description ol {
    list-style: decimal;
  }

  .${POPOVER_CLASS} .driver-popover-description strong {
    font-weight: 600;
  }

  .${POPOVER_CLASS} .driver-popover-description em {
    font-style: italic;
  }

  .${POPOVER_CLASS} .driver-popover-description a {
    color: ${color('primary600')};
    text-decoration: underline;
  }

  .${POPOVER_CLASS} .driver-popover-description code {
    padding: 0 4px;
    font-family: monospace;
    background-color: ${color('neutral100')};
    border-radius: 4px;
  }

  .${POPOVER_CLASS} .driver-popover-footer {
    margin-top: 16px;
  }

  .${POPOVER_CLASS} .driver-popover-progress-text {
    font-size: 1.2rem;
    color: ${color('neutral600')};
  }

  .${POPOVER_CLASS} .driver-popover-footer button {
    padding: 8px 16px;
    font-family: inherit;
    font-size: 1.2rem;
    font-weight: 600;
    line-height: 1.33;
    text-shadow: none;
    color: ${color('neutral800')};
    background-color: ${color('neutral0')};
    border: 1px solid ${color('neutral200')};
    border-radius: 4px;
  }

  .${POPOVER_CLASS} .driver-popover-footer .driver-popover-next-btn {
    color: ${color('buttonNeutral0')};
    background-color: ${color('buttonPrimary600')};
    border-color: ${color('buttonPrimary600')};
  }

  .${POPOVER_CLASS} .driver-popover-footer button:focus-visible,
  .${POPOVER_CLASS} .driver-popover-close-btn:focus-visible {
    outline: 2px solid ${color('primary600')};
    outline-offset: 2px;
  }

  .${POPOVER_CLASS} .driver-popover-close-btn {
    color: ${color('neutral500')};
  }

  .${POPOVER_CLASS} .driver-popover-close-btn:hover {
    color: ${color('neutral800')};
  }

  .${POPOVER_CLASS} .driver-popover-arrow-side-left.driver-popover-arrow {
    border-left-color: ${color('neutral0')};
  }

  .${POPOVER_CLASS} .driver-popover-arrow-side-right.driver-popover-arrow {
    border-right-color: ${color('neutral0')};
  }

  .${POPOVER_CLASS} .driver-popover-arrow-side-top.driver-popover-arrow {
    border-top-color: ${color('neutral0')};
  }

  .${POPOVER_CLASS} .driver-popover-arrow-side-bottom.driver-popover-arrow {
    border-bottom-color: ${color('neutral0')};
  }
`;
