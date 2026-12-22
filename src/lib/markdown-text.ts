import { marked } from 'marked';

/** Render short, author-written markdown from frontmatter fields (problem, outcome, intro…). */
export function renderMarkdown(src: string | undefined): string {
  if (!src?.trim()) return '';
  const html = marked.parse(src, { async: false, gfm: true }) as string;
  // Same rule as rehypeNewTab, which only runs on Markdown bodies.
  return html.replace(/<a (?=href="(?!#|mailto:))/g, '<a target="_blank" rel="noopener" ');
}
