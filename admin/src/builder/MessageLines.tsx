import { Fragment } from 'react';

/** Alert bodies are paragraphs, which may not contain lists; each message becomes a line. */
export const MessageLines = ({ messages }: { messages: string[] }) => (
  <>
    {[...new Set(messages)].map((message, index) => (
      <Fragment key={message}>
        {index > 0 ? <br /> : null}
        {message}
      </Fragment>
    ))}
  </>
);
