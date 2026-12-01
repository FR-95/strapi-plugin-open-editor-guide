import { describe, expect, it } from 'vitest';

import {
  isSafeHref,
  type NodeFactory,
  parseMarkdown,
  renderMarkdown,
  renderPlainText,
} from './markdown';

/** Minimal stand-in for `document`: it has no innerHTML, so text can only become text nodes. */
class FakeNode {
  readonly children: FakeNode[] = [];
  readonly attributes: Array<[string, string]> = [];
  constructor(
    readonly tag: string | null,
    readonly text = ''
  ) {}
  append(...nodes: FakeNode[]) {
    this.children.push(...nodes);
  }
  setAttribute(name: string, value: string) {
    this.attributes.push([name, value]);
  }
}

const factory = {
  createElement: (tag: string) => new FakeNode(tag),
  createTextNode: (text: string) => new FakeNode(null, text),
  createDocumentFragment: () => new FakeNode('#fragment'),
} as unknown as NodeFactory;

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const serialize = (node: FakeNode): string => {
  if (node.tag === null) {
    return escapeHtml(node.text);
  }
  const inner = node.children.map(serialize).join('');
  if (node.tag === '#fragment') {
    return inner;
  }
  const attributes = node.attributes
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join('');
  return node.tag === 'br' ? '<br>' : `<${node.tag}${attributes}>${inner}</${node.tag}>`;
};

const html = (source: string) => serialize(renderMarkdown(source, factory) as unknown as FakeNode);

describe('renderMarkdown', () => {
  it('renders paragraphs, line breaks and inline formatting', () => {
    expect(html('Use **bold**, *italic* and `code`.\nNext line\n\nSecond paragraph')).toBe(
      '<p>Use <strong>bold</strong>, <em>italic</em> and <code>code</code>.<br>Next line</p>' +
        '<p>Second paragraph</p>'
    );
  });

  it('renders unordered and ordered lists', () => {
    expect(html('Steps:\n- one\n- **two**\n\n1. first\n2. second')).toBe(
      '<p>Steps:</p><ul><li>one</li><li><strong>two</strong></li></ul>' +
        '<ol><li>first</li><li>second</li></ol>'
    );
  });

  it('opens safe links in a new tab without access to the admin window', () => {
    expect(html('[Docs](https://docs.strapi.io) and [settings](/admin/settings)')).toBe(
      '<p><a href="https://docs.strapi.io" target="_blank" rel="noopener noreferrer">Docs</a> and ' +
        '<a href="/admin/settings" target="_blank" rel="noopener noreferrer">settings</a></p>'
    );
  });

  it('keeps HTML as text and drops unsafe links', () => {
    expect(
      html('<img src=x onerror="alert(1)"> <script>alert(2)</script> [click](javascript:void 0)')
    ).toBe(
      '<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &lt;script&gt;alert(2)&lt;/script&gt; ' +
        '[click](javascript:void 0)</p>'
    );
    expect(html('[click](javascript:alert)')).toBe('<p>click</p>');
  });

  it('leaves unmatched markers as text', () => {
    expect(html('2 * 3 = 6 and **open')).toBe('<p>2 * 3 = 6 and **open</p>');
  });

  it('renders plain text without interpreting Markdown', () => {
    const fragment = renderPlainText('**not bold** <b>', factory) as unknown as FakeNode;
    expect(serialize(fragment)).toBe('<p>**not bold** &lt;b&gt;</p>');
  });

  it('returns no blocks for empty text', () => {
    expect(parseMarkdown('\n  \n')).toEqual([]);
  });
});

describe('isSafeHref', () => {
  it.each([
    'https://example.com/a?b=c',
    'http://example.com',
    'mailto:editor@example.com',
    '/admin/plugins/open-editor-guide',
  ])('accepts %s', (href) => {
    expect(isSafeHref(href)).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.example',
    '/\\evil.example',
    'java\tscript:alert(1)',
    ' https://example.com',
    'relative/path',
  ])('rejects %s', (href) => {
    expect(isSafeHref(href)).toBe(false);
  });
});
