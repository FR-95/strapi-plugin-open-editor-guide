import { useEffect, useRef } from 'react';
import styled from 'styled-components';

import { renderMarkdown } from '../runtime/markdown';

const theme = (props: object) => (props as { theme: { colors: Record<string, string> } }).theme;

const Preview = styled.div`
  padding: 8px 12px;
  font-size: 1.4rem;
  line-height: 1.5;
  color: ${(props) => theme(props).colors.neutral700};
  background-color: ${(props) => theme(props).colors.neutral100};
  border-radius: 4px;

  p,
  ul,
  ol {
    margin: 0 0 8px;
  }

  > :last-child {
    margin-bottom: 0;
  }

  ul,
  ol {
    padding-left: 20px;
  }

  ul {
    list-style: disc;
  }

  ol {
    list-style: decimal;
  }

  strong {
    font-weight: 600;
  }

  em {
    font-style: italic;
  }

  a {
    color: ${(props) => theme(props).colors.primary600};
    text-decoration: underline;
  }

  code {
    padding: 0 4px;
    font-family: monospace;
    background-color: ${(props) => theme(props).colors.neutral200};
    border-radius: 4px;
  }
`;

/** Shows a tour text as editors will see it, built with the same renderer as the popover. */
export const MarkdownPreview = ({ text, label }: { text: string; label: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.replaceChildren(renderMarkdown(text));
  }, [text]);
  return <Preview ref={ref} aria-label={label} />;
};
