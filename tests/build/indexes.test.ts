import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE, built, page } from './helpers';

// Notes published from the CMS are added to the list, so assert on the starter
// notes' relative order (and draft exclusion), not on the exact list.
const starterOrder = (hrefs: (string | undefined)[], starter: string[]) => hrefs.filter((h) => h && starter.includes(h));

describe('/writing/', () => {
  const p = page('/writing/');
  const cards = p.querySelectorAll('a.latest-card, a.wcard');

  it('has the nav name as its title, an intro, and no second heading above the latest post', () => {
    expect(p.querySelector('h1.page-title')?.text.replace(/\s+/g, ' ').trim()).toBe('Writing.');
    expect(p.querySelector('.page-intro')?.text).toBeTruthy();
    expect(p.querySelector('header .page-rule')).not.toBeNull();
    expect(p.querySelectorAll('main h2').map((h) => h.text)).toEqual(['Series', 'Posts']);
  });

  it('lists published posts newest first, the latest one large and once', () => {
    expect(p.querySelectorAll('a.latest-card')).toHaveLength(1);
    expect(cards.length).toBeGreaterThan(1);
    const hrefs = cards.map((c) => c.getAttribute('href'));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) expect(href).toMatch(new RegExp(`^${BASE}/writing/`));
    const dates = cards.map((c) => Date.parse(c.querySelector('time')!.getAttribute('datetime')!));
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it('links every series with published parts, with its name, description and size', () => {
    const rows = p.querySelectorAll('a.srow');
    expect(rows.map((r) => r.getAttribute('href')).sort()).toEqual([`${BASE}/writing/genai-reliability/`, `${BASE}/writing/mingraph/`]);
    for (const row of rows) {
      expect(row.querySelectorAll('[data-idea] svg')).toHaveLength(1);
      expect(row.querySelector('.sname')?.text).toBeTruthy();
      expect(row.querySelector('.sdesc')?.text).toBeTruthy();
      expect(row.querySelector('.card-meta')?.text).toMatch(/^(1 part|\d+ parts) \u00b7 \d+ min$/);
    }
  });

  it('leaves the parts of a full series out of the posts grid', () => {
    for (const card of p.querySelectorAll('a.wcard')) expect(card.getAttribute('href')).not.toContain('/mingraph/');
  });

  it('shows date and read time on every card, and no series names', () => {
    for (const card of cards) {
      expect(card.querySelector('.card-meta')?.text).toMatch(/^(Latest \u00b7 )?\w{3} \d{1,2}, \d{4} \u00b7 \d+ min$/);
      expect(card.querySelector('.card-meta')?.text).not.toMatch(/part|series/i);
    }
    expect(p.querySelector('a.latest-card .card-meta')?.text).toMatch(/^Latest /);
    expect(p.querySelector('a.latest-card .pill')?.text.trim()).toBe('Read the post');
    expect(p.querySelector('main')?.toString()).not.toMatch(/[→↗←]/);
  });

  it('shows the idea drawing on every card, with no cover image, description or tag filter', () => {
    expect(p.querySelectorAll('.latest-media [data-idea] svg')).toHaveLength(1);
    expect(p.querySelectorAll('.latest-media img')).toHaveLength(0);
    for (const card of p.querySelectorAll('a.wcard')) {
      expect(card.querySelectorAll('[data-idea] svg')).toHaveLength(1);
      expect(card.querySelector('.wtitle')?.text).toBeTruthy();
      expect(card.querySelector('.wdesc')).toBeNull();
    }
    expect(p.querySelector('.tag-filter')).toBeNull();
  });
});

describe('/notes/', () => {
  const p = page('/notes/');
  it('has the nav name as its title', () => {
    expect(p.querySelector('h1.page-title')?.text.replace(/\s+/g, ' ').trim()).toBe('Notes.');
  });

  it('groups notes by month, newest first, without drafts', () => {
    const months = p.querySelectorAll('.month-group h2').map((h) => Date.parse(`1 ${h.text}`));
    expect(months.length).toBeGreaterThan(0);
    expect(months).toEqual([...months].sort((a, b) => b - a));
    const rows = p.querySelectorAll('a.note-row');
    const hrefs = rows.map((a) => a.getAttribute('href'));
    const starter = [`${BASE}/notes/dataclass-slots/`, `${BASE}/notes/reading-a-flame-graph/`];
    expect(starterOrder(hrefs, starter)).toEqual(starter);
    expect(hrefs).not.toContain(`${BASE}/notes/half-written-thought/`);
    const slots = rows.find((a) => a.getAttribute('href') === starter[0])!;
    expect(slots.querySelector('.note-date')?.text).toBe('Sep 12');
    expect(slots.querySelector('.note-tags')?.text).toBe('python');
  });
});

describe('/notes/ pagination', () => {
  // The number of notes grows from the CMS, so check whatever pages were built.
  const pages: number[] = [];
  for (let n = 1; n === 1 || built(`/notes/${n}/`); n++) pages.push(n);
  const route = (n: number) => (n === 1 ? '/notes/' : `/notes/${n}/`);

  it('shows at most 10 notes per page and never builds /notes/1/', () => {
    for (const n of pages) expect(page(route(n)).querySelectorAll('a.note-row').length).toBeLessThanOrEqual(10);
    expect(built('/notes/1/')).toBe(false);
  });

  it('links every page with Newer/Older and marks the current page', () => {
    for (const n of pages) {
      const nav = page(route(n)).querySelector('nav.pagination');
      if (pages.length === 1) {
        expect(nav).toBeNull();
        continue;
      }
      expect(nav?.querySelector('[aria-current="page"]')?.text).toBe(String(n));
      expect(nav?.querySelectorAll('.pg-num').length).toBe(pages.length);
      expect(nav?.querySelector('a[rel="prev"]')?.getAttribute('href') ?? null).toBe(n > 1 ? `${BASE}${route(n - 1)}` : null);
      expect(nav?.querySelector('a[rel="next"]')?.getAttribute('href') ?? null).toBe(n < pages.length ? `${BASE}${route(n + 1)}` : null);
    }
  });
});

describe('/projects/', () => {
  const p = page('/projects/');

  it('has the nav name as its title and no second heading', () => {
    expect(p.querySelectorAll('main h2')).toHaveLength(0);
    expect(p.querySelector('h1.page-title')?.text.replace(/\s+/g, ' ').trim()).toBe('Projects.');
  });

  it('shows the newest project as the featured card, with the CMS summary', () => {
    const cards = p.querySelectorAll('a.feat');
    expect(cards).toHaveLength(1);
    expect(cards[0].getAttribute('href')).toMatch(new RegExp(`^${BASE}/projects/[^/]+/$`));
    // the summary is CMS text, so check it came from the featured project's own file
    const id = cards[0].getAttribute('href')!.split('/').at(-2)!;
    const source = readFileSync(`src/content/projects/${id}/index.md`, 'utf8');
    const desc = cards[0].querySelector('.feat-desc')!.text.trim();
    expect(desc.length).toBeGreaterThan(0);
    expect(source).toContain(desc.split('\n')[0]);
    expect(cards[0].querySelector('.feat-cta')?.text.trim()).toBe('View case study');
    const featured = cards[0].getAttribute('href');
    expect(p.querySelectorAll('.proj-rows a').map((a) => a.getAttribute('href'))).not.toContain(featured);
    expect(p.querySelector('main')?.toString()).not.toMatch(/[→↗←]/);
  });
});

describe('/writing/mingraph/ (series index)', () => {
  const p = page('/writing/mingraph/');

  it('starts with a button back to the writing page', () => {
    const back = p.querySelector('.page-head-x a.back-link');
    expect(back?.getAttribute('href')).toBe(`${BASE}/writing/`);
    expect(back?.text.trim()).toBe('Back to writing');
    expect(back?.nextElementSibling?.tagName).toBe('H1');
  });

  it('titles the page with the series name and lists every part in order with read time', () => {
    expect(p.querySelector('h1.page-title')?.text.replace(/\s+/g, ' ').trim()).toBe('Mingraph series.');
    expect(p.querySelectorAll('main h2')).toHaveLength(0);
    const rows = p.querySelectorAll('ol.rows a.row');
    expect(rows).toHaveLength(8);
    expect(rows.map((r) => r.querySelector('.row-label')?.text)).toEqual(['Part 1', 'Part 2', 'Part 3', 'Part 4', 'Part 5', 'Part 6', 'Part 7', 'Part 8']);
    expect(rows[0].getAttribute('href')).toBe(`${BASE}/writing/mingraph/phase-0-oop-finally-clicked/`);
    for (const r of rows) {
      expect(r.querySelector('.row-time')?.text).toMatch(/^\d+ min$/);
      expect(r.querySelectorAll('[data-idea] svg')).toHaveLength(1);
      expect(r.querySelectorAll('[data-idea] rect.insight').length).toBeGreaterThan(0);
    }
  });
});
