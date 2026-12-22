import { describe, expect, it } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import type { Root } from 'hast';
import { remarkReadingTime } from '../../src/markdown/remark-reading-time';
import { rehypeCodeFrame } from '../../src/markdown/rehype-code-frame';
import { rehypeMermaid } from '../../src/markdown/rehype-mermaid';
import { rehypeFigure } from '../../src/markdown/rehype-figure';
import { rehypeTableWrap } from '../../src/markdown/rehype-table-wrap';
import { rehypeBaseLinks } from '../../src/markdown/rehype-base-links';
import { rehypeNewTab } from '../../src/markdown/rehype-new-tab';
import { renderMarkdown } from '../../src/lib/markdown-text';
import { rehypeSideImage } from '../../src/markdown/rehype-side-image';
import { rehypePico } from '../../src/markdown/rehype-pico';
import { rehypeSummaryBox } from '../../src/markdown/rehype-summary-box';

function html(md: string, ...plugins: Array<() => (tree: Root) => void>): string {
  let p = unified().use(remarkParse).use(remarkGfm).use(remarkRehype);
  for (const plugin of plugins) p = p.use(plugin);
  return String(p.use(rehypeStringify).processSync(md));
}

describe('remarkReadingTime', () => {
  it('stores whole minutes (at least 1) on astro frontmatter', () => {
    const file = { data: {} as Record<string, any> };
    const tree = unified().use(remarkParse).parse('word '.repeat(600));
    remarkReadingTime()(tree, file);
    expect(file.data.astro.frontmatter.minutesRead).toBe(3);

    const short = { data: {} as Record<string, any> };
    remarkReadingTime()(unified().use(remarkParse).parse('hi'), short);
    expect(short.data.astro.frontmatter.minutesRead).toBe(1);
  });
});

describe('rehypeMermaid', () => {
  it('turns a mermaid code block into a panel holding the escaped source', () => {
    const out = html('```mermaid\ngraph LR; A-->B<C\n```', rehypeMermaid);
    expect(out).toContain('<figure class="mermaid-panel" data-mermaid="">');
    expect(out).toContain('<pre class="mermaid-src">graph LR; A-->B&#x3C;C\n</pre>');
    expect(out).not.toContain('language-mermaid');
  });

  it('leaves other code blocks alone', () => {
    expect(html('```python\nx = 1\n```', rehypeMermaid)).toContain('language-python');
  });
});

describe('rehypeFigure', () => {
  it('wraps a titled standalone image in a figure with a caption', () => {
    const out = html('![Alt](./a.png "The caption")', rehypeFigure);
    expect(out).toBe('<figure class="md-figure"><img src="./a.png" alt="Alt" title="The caption"><figcaption>The caption</figcaption></figure>');
  });

  it('leaves untitled or inline images alone', () => {
    expect(html('![Alt](./a.png)', rehypeFigure)).toBe('<p><img src="./a.png" alt="Alt"></p>');
    expect(html('Text ![Alt](./a.png "t") more', rehypeFigure)).toContain('<p>Text');
  });
});

describe('rehypeTableWrap', () => {
  it('wraps tables in a horizontally scrollable container', () => {
    const out = html('| a | b |\n|---|---|\n| 1 | 2 |', rehypeTableWrap);
    expect(out).toMatch(/^<div class="table-wrap"><table>/);
    expect(out).toMatch(/<\/table><\/div>$/);
  });
});

describe('rehypeCodeFrame', () => {
  // Shape copied from real Astro 7 + Shiki output (properties use `class`, not `className`).
  const shikiPre = (meta: string, lang = 'python'): Root => ({
    type: 'root',
    children: [{
      type: 'element', tagName: 'pre',
      properties: { class: 'astro-code architect-ide', tabindex: '0', dataLanguage: lang, 'data-meta': meta },
      children: [{ type: 'element', tagName: 'code', properties: {}, children: [{ type: 'text', value: 'x = 1' }] }],
    }],
  });
  const run = (tree: Root) => { rehypeCodeFrame()(tree); return String(unified().use(rehypeStringify).stringify(tree)); };

  it('wraps Shiki output in a frame with a language label and a Copy button', () => {
    const out = run(shikiPre('title="retry.py" {6-8}'));
    expect(out).toMatch(/^<figure class="code-frame" data-lang="python"><figcaption class="code-head"><span class="code-lang">retry.py<\/span>/);
    expect(out).not.toContain('code-dots');
    expect(out).toContain('<button class="code-copy" type="button" data-copy hidden>Copy</button>');
    expect(out).toContain('<pre class="astro-code architect-ide"');
  });

  it('falls back to the language as the title', () => {
    expect(run(shikiPre('', 'bash'))).toContain('<span class="code-lang">bash</span>');
  });

  it('ignores <pre> elements that are not Shiki output', () => {
    const tree: Root = { type: 'root', children: [{ type: 'element', tagName: 'pre', properties: {}, children: [] }] };
    expect(run(tree)).toBe('<pre></pre>');
  });
});

describe('rehypeBaseLinks', () => {
  const run = (md: string, base: string) =>
    String(unified().use(remarkParse).use(remarkRehype).use(rehypeBaseLinks, { base }).use(rehypeStringify).processSync(md));

  it('prefixes root-relative links and images written in markdown', () => {
    const out = run('[post](/writing/foo/) ![pic](/uploads/a.png)', '/thearchitectsmind');
    expect(out).toContain('href="/thearchitectsmind/writing/foo/"');
    expect(out).toContain('src="/thearchitectsmind/uploads/a.png"');
  });

  it('leaves external, protocol-relative, fragment, relative and already-based URLs alone', () => {
    const out = run('[a](https://x.com) [b](//cdn.x.com/y) [c](#top) ![d](./d.png) [e](/thearchitectsmind/notes/)', '/thearchitectsmind');
    expect(out).toContain('href="https://x.com"');
    expect(out).toContain('href="//cdn.x.com/y"');
    expect(out).toContain('href="#top"');
    expect(out).toContain('src="./d.png"');
    expect(out).toContain('href="/thearchitectsmind/notes/"');
  });

  it('is a no-op when the site lives at the domain root', () => {
    expect(run('[post](/writing/foo/)', '/')).toContain('href="/writing/foo/"');
  });
});

describe.each([
  ['rehypeNewTab', (md: string) => html(md, rehypeNewTab)],
  ['renderMarkdown', renderMarkdown],
])('links in content: %s', (_name, render) => {
  it('opens links in a new tab', () => {
    for (const href of ['https://x.com', '/writing/foo/']) {
      const out = render(`[a](${href})`);
      expect(out).toContain(`href="${href}"`);
      expect(out).toContain('target="_blank"');
      expect(out).toContain('rel="noopener"');
    }
  });

  it('keeps in-page jumps and email links in the same tab', () => {
    expect(render('[a](#top) [b](mailto:a@b.co)')).not.toContain('target=');
  });
});

describe('rehypeSideImage', () => {
  const md = (src: string) => html(src, rehypeSideImage);

  it('puts an image titled "left" beside the text that follows it, up to the next heading', () => {
    const out = md('## What I do\n\n![Pico](./p.png "left")\n\nFirst.\n\nSecond.\n\n## Next\n\nAfter.');
    expect(out).toBe(
      '<h2>What I do</h2>\n<div class="md-split md-split-left"><div class="md-split-media"><img src="./p.png" alt="Pico"></div><div class="md-split-text"><p>First.</p>\n<p>Second.</p></div></div>\n<h2>Next</h2>\n<p>After.</p>',
    );
  });

  it('supports "right"', () => {
    expect(md('![Pico](./p.png "right")\n\nText.')).toContain('<div class="md-split md-split-right">');
  });

  it('"left: note" adds a handwritten note with an arrow that reveals on scroll', () => {
    const out = md('![Pico](./p.png "left: Build it. Break it.")\n\nText.');
    expect(out).toContain('<div class="md-split md-split-left">');
    expect(out).toContain('<div class="md-split-media" data-reveal-note="">');
    expect(out).toContain('<span class="md-note-text">Build it. Break it.</span>');
    expect(out).toMatch(/<svg class="md-note-arrow" viewBox="0 0 120 80" aria-hidden="true"><path pathLength="1" d="[^"]+"><\/path><path class="md-note-arrow-head" pathLength="1" d="[^"]+"><\/path><\/svg>/);
    expect(out).toContain('<img src="./p.png" alt="Pico">');
  });

  it('"left: thought: …" adds a thought bubble (no arrow) that reveals on scroll', () => {
    const out = md('![Pico](./p.png "left: thought: Still so much to learn…")\n\nText.');
    expect(out).toContain('<div class="md-split-media" data-reveal-note="">');
    expect(out).toContain('<span class="md-thought"><span class="md-thought-text">Still so much to learn…</span></span>');
    expect(out).not.toContain('md-note-arrow');
  });

  it('"right: text: …" adds a plain handwritten note (no arrow, no bubble)', () => {
    const out = md('![Pico](./p.png "right: text: Keeping things fun and honest")\n\nText.');
    expect(out).toContain('<div class="md-split md-split-right">');
    expect(out).toContain('<span class="md-note md-note-plain"><span class="md-note-text">Keeping things fun and honest</span></span>');
    expect(out).not.toContain('md-note-arrow');
    expect(out).not.toContain('md-thought');
  });

  it('leaves images with any other title (captions) alone', () => {
    expect(md('![Pico](./p.png "A caption")\n\nText.')).not.toContain('md-split');
  });
});

describe('rehypePico', () => {
  it('pairs a Pico line with the paragraph before it as a margin note', () => {
    const out = html('Para one.\n\nPico: "Hmm?"', rehypePico);
    expect(out).toMatch(/^<div class="pico-row"><p>Para one\.<\/p><aside class="pico">/);
    expect(out).toContain('<span class="pico-av" aria-hidden="true"><i></i></span>');
    expect(out).toContain('<span class="pico-text"><span class="pico-name">Pico</span>Hmm?</span></aside></div>');
    expect(out).not.toContain('Pico:');
  });

  it('accepts curly quotes and keeps inline formatting', () => {
    const out = html('Before.\n\nPico: \u201cWhy `self` here?\u201d', rehypePico);
    expect(out).toContain('Why <code>self</code> here?</span></aside>');
  });

  it('works when the Pico line is the first thing in the post', () => {
    const out = html('Pico: "First!"', rehypePico);
    expect(out).toMatch(/^<div class="pico-row"><aside class="pico">/);
  });

  it('leaves Pico lines inside lists, quotes or sentences alone', () => {
    for (const md of ['- Pico: "x"', '> Pico: "x"', 'I said Pico: "x" today', 'Pico: no quotes here']) {
      expect(html(md, rehypePico), md).not.toContain('pico-row');
    }
  });
});

describe('rehypeSummaryBox', () => {
  it('turns the TL;DR blockquote into a bordered box with a new heading', () => {
    const out = html('> **TL;DR (for humans)**\n>\n> - one\n> - two', rehypeSummaryBox);
    expect(out).toMatch(/^<section class="box box-tldr"><p class="box-h">TL;DR, for humans<\/p>/);
    expect(out).toContain('<li>one</li>');
    expect(out).not.toContain('<blockquote');
  });

  it('turns the AIDR blockquote into a quiet box, with straight or curly apostrophes', () => {
    for (const title of ["AIDR (AI, don't read)", 'AIDR (AI, don\u2019t read)']) {
      const out = html(`> **${title}**\n>\n> Hello, crawler.`, rehypeSummaryBox);
      expect(out).toMatch(/^<section class="box box-aidr"><p class="box-h">AIDR, AI don\u2019t read<\/p>/);
      expect(out).toContain('<p>Hello, crawler.</p>');
    }
  });

  it('turns "In a hurry?" into the bordered box and leaves other quotes as pull quotes', () => {
    expect(html('> **In a hurry?**\n>\n> Read this.', rehypeSummaryBox)).toContain('<section class="box box-tldr"><p class="box-h">In a hurry?</p>');
    expect(html('> A real quote.', rehypeSummaryBox)).toContain('<blockquote>');
    expect(html('> **Bold start** then text.', rehypeSummaryBox)).toContain('<blockquote>');
  });
});

