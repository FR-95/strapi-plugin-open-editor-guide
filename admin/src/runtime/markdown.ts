/**
 * The Markdown subset of tour texts: paragraphs, line breaks, lists, **bold**, *italic*, `code`
 * and links. It is turned into DOM nodes and never parsed as HTML (ADR 0004).
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'break' };

export type Block =
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] };

/** The parts of `document` the renderer uses, so tests can pass a stand-in. */
export interface NodeFactory {
  createElement(tag: string): HTMLElement;
  createTextNode(text: string): Text;
  createDocumentFragment(): DocumentFragment;
}

const UNORDERED_ITEM = /^\s*[-*]\s+(.*)$/;
const ORDERED_ITEM = /^\s*\d+[.)]\s+(.*)$/;

const INLINE_RULES: Array<[RegExp, (match: RegExpExecArray) => Inline]> = [
  [/\*\*(?!\s)(.+?)(?<!\s)\*\*/y, (match) => ({ type: 'strong', children: parseInline(match[1]) })],
  [/\*(?!\s)(.+?)(?<!\s)\*/y, (match) => ({ type: 'em', children: parseInline(match[1]) })],
  [/`([^`]+)`/y, (match) => ({ type: 'code', text: match[1] })],
  [
    /\[([^\]]+)\]\(([^)\s]+)\)/y,
    (match) =>
      isSafeHref(match[2])
        ? { type: 'link', href: match[2], children: parseInline(match[1]) }
        : { type: 'text', text: match[1] },
  ],
];

/** Absolute http(s) and mailto links and paths of this site; never javascript:, data: or //host. */
export const isSafeHref = (href: string) => {
  const hasControlOrSpace = [...href].some((char) => char.charCodeAt(0) <= 32 || char === '\x7f');
  if (hasControlOrSpace || href.includes('\\')) {
    return false;
  }
  return /^(?:https?:\/\/|mailto:)/i.test(href) || (href.startsWith('/') && !href.startsWith('//'));
};

export const parseInline = (source: string): Inline[] => {
  const result: Inline[] = [];
  let text = '';
  let index = 0;
  outer: while (index < source.length) {
    for (const [pattern, build] of INLINE_RULES) {
      pattern.lastIndex = index;
      const match = pattern.exec(source);
      if (match) {
        if (text) {
          result.push({ type: 'text', text });
          text = '';
        }
        // build() parses nested text with the same regex objects, so take the end position first.
        index += match[0].length;
        result.push(build(match));
        continue outer;
      }
    }
    text += source[index];
    index += 1;
  }
  if (text) {
    result.push({ type: 'text', text });
  }
  return result;
};

export const parseMarkdown = (source: string): Block[] => {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | undefined;

  const closeParagraph = () => {
    if (paragraph.length > 0) {
      const children = paragraph.flatMap((line, index): Inline[] =>
        index === 0 ? parseInline(line) : [{ type: 'break' }, ...parseInline(line)]
      );
      blocks.push({ type: 'paragraph', children });
      paragraph = [];
    }
  };
  const closeList = () => {
    if (list) {
      blocks.push({ type: 'list', ordered: list.ordered, items: list.items.map(parseInline) });
      list = undefined;
    }
  };

  for (const line of source.replace(/\r\n?/g, '\n').split('\n')) {
    const unordered = UNORDERED_ITEM.exec(line);
    const item = unordered ?? ORDERED_ITEM.exec(line);
    if (item) {
      closeParagraph();
      const ordered = !unordered;
      if (list && list.ordered !== ordered) {
        closeList();
      }
      list ??= { ordered, items: [] };
      list.items.push(item[1].trim());
    } else if (line.trim() === '') {
      closeList();
      closeParagraph();
    } else {
      closeList();
      paragraph.push(line.trim());
    }
  }
  closeList();
  closeParagraph();
  return blocks;
};

const renderNode = (factory: NodeFactory, node: Inline): Node => {
  switch (node.type) {
    case 'text':
      return factory.createTextNode(node.text);
    case 'break':
      return factory.createElement('br');
    case 'code': {
      const element = factory.createElement('code');
      element.append(factory.createTextNode(node.text));
      return element;
    }
    case 'strong':
    case 'em': {
      const element = factory.createElement(node.type);
      element.append(...renderInline(factory, node.children));
      return element;
    }
    case 'link': {
      const element = factory.createElement('a');
      element.setAttribute('href', node.href);
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
      element.append(...renderInline(factory, node.children));
      return element;
    }
  }
};

const renderInline = (factory: NodeFactory, nodes: Inline[]): Node[] =>
  nodes.map((node) => renderNode(factory, node));

export const renderMarkdown = (source: string, factory: NodeFactory = document) => {
  const fragment = factory.createDocumentFragment();
  for (const block of parseMarkdown(source)) {
    if (block.type === 'paragraph') {
      const paragraph = factory.createElement('p');
      paragraph.append(...renderInline(factory, block.children));
      fragment.append(paragraph);
    } else {
      const list = factory.createElement(block.ordered ? 'ol' : 'ul');
      for (const item of block.items) {
        const entry = factory.createElement('li');
        entry.append(...renderInline(factory, item));
        list.append(entry);
      }
      fragment.append(list);
    }
  }
  return fragment;
};

/** Plain text, for descriptions from the Content Manager configuration. */
export const renderPlainText = (source: string, factory: NodeFactory = document) => {
  const fragment = factory.createDocumentFragment();
  const paragraph = factory.createElement('p');
  paragraph.append(factory.createTextNode(source));
  fragment.append(paragraph);
  return fragment;
};
