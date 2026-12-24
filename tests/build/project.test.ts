import { describe, expect, it } from 'vitest';
import { parse } from 'node-html-parser';
import { renderMarkdown } from '../../src/lib/markdown-text';
import { BASE, page, published } from './helpers';

// Projects are edited in the CMS, so each page is checked against its own file, not fixed text.
const projects = published('projects');

it('has a published project to check', () => {
  expect(projects.length).toBeGreaterThan(0);
});

describe.each(projects)('$route', ({ route, data }) => {
  const p = page(route);
  const problem = data.problem?.trim();
  const links = [data.links?.repo, data.links?.demo].filter(Boolean);

  it('shows the kicker without a year, the title, and a table of Problem and Links only', () => {
    expect(p.querySelector('.article-kicker')?.text).toBe(problem ? 'Case study' : 'Project');
    expect(p.querySelector('h1.article-title')?.text).toBe(data.title);
    expect(p.querySelector('.article-lead')).toBeNull();
    const rows = Object.fromEntries(p.querySelectorAll('.article-head dl.cs-table > div').map((r) => [r.querySelector('dt')!.text, r.querySelector('dd')!]));
    expect(Object.keys(rows)).toEqual([...(problem ? ['Problem'] : []), ...(links.length ? ['Links'] : [])]);
    if (problem) expect(rows.Problem.text.trim()).toBe(parse(renderMarkdown(problem)).text.trim());
    if (links.length) expect(rows.Links.querySelectorAll('a').map((a) => a.getAttribute('href'))).toEqual(links);
  });

  it('puts the facts in the sidebar, one stack item per line', () => {
    const facts = p.querySelector('.article-shell aside.cs-facts')!;
    const items = Object.fromEntries(facts.querySelectorAll('dl > div').map((d) => [d.querySelector('dt')!.text, d.querySelector('dd')!]));
    expect(Object.keys(items)).toEqual(['Year', ...(problem && data.role ? ['Role'] : []), ...(problem && data.timeline ? ['Timeline'] : []), 'Stack']);
    expect(items.Year.text).toBe(String(new Date(data.date).getUTCFullYear()));
    expect(items.Stack.querySelectorAll('li').map((li) => li.text)).toEqual(data.stack);
  });

  it('drops the old meta grid, the cards and the lessons', () => {
    expect(p.querySelector('.cs-meta')).toBeNull();
    expect(p.querySelector('.cs-cards')).toBeNull();
    expect(p.querySelector('aside.lessons')).toBeNull();
    expect(p.querySelector('.article-head a.back-link')?.getAttribute('href')).toBe(`${BASE}/projects/`);
    expect(p.querySelector('.article-head a.back-link')?.text.trim()).toBe('Back to projects');
    const first = p.querySelector('.article-head .back-link')!.nextElementSibling!;
    if (p.querySelector('figure.cs-cover')) expect(first.classNames).toContain('cs-cover');
  });
});
