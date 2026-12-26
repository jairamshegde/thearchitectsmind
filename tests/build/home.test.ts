import { readdirSync, readFileSync } from 'node:fs';
import { parseFrontmatter } from '@astrojs/markdown-remark';
import { describe, expect, it } from 'vitest';
import { BASE, page, published } from './helpers';

describe('home page', () => {
  const home = page('/');

  it('orders sections Hero → Writing → Series → Featured project → Notes', () => {
    const ids = home.querySelectorAll('main > section').map((s) => s.getAttribute('id'));
    expect(ids).toEqual(['hero', 'writing', 'series', 'projects', 'notes']);
  });

  it('shows the two-line title with an accent period, subtitle, a primary button and two links', () => {
    const hero = home.querySelector('#hero')!;
    expect(hero.querySelectorAll('h1')).toHaveLength(1);
    const lines = hero.querySelectorAll('h1 .mask');
    expect(lines.map((l) => l.text)).toEqual(['In search of', 'intuition.']);
    expect(lines[1].querySelector('.accent-dot')?.text).toBe('.');
    expect(hero.querySelector('h1')?.text.replace(/\s+/g, ' ').trim()).toBe('In search of intuition.');
    expect(hero.querySelector('.hero-sub')?.text).toBe('An AI engineer’s working notes on building reliable agents, designing evals, and shipping AI that survives production.');
    const links = hero.querySelectorAll('.hero-actions a');
    expect(links.map((a) => a.text.trim())).toEqual(['Read the Writing', 'Projects', 'About']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual([`${BASE}/writing/`, `${BASE}/projects/`, `${BASE}/about/`]);
    expect(links[0].classList.contains('pill-accent')).toBe(true);
  });

  it('shows up to four latest posts outside the featured series, each with its cover', () => {
    const section = home.querySelector('#writing')!;
    expect(section.querySelector('h2')?.text).toBe('Writing');
    expect(section.querySelector('.sec-top a')?.text.trim()).toBe('All writing');
    expect(section.querySelector('.sec-top a')?.getAttribute('href')).toBe(`${BASE}/writing/`);
    const cards = section.querySelectorAll('a.idea');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(4);
    for (const card of cards) {
      expect(card.getAttribute('href')).toMatch(new RegExp(`^${BASE}/writing/`));
      expect(card.getAttribute('href')).not.toContain('/mingraph/');
      expect(card.querySelector('h3')?.text).toBeTruthy();
      expect(card.querySelector('.idea-meta')?.text).toMatch(/^\w{3} \d{1,2}, \d{4} · \d+ min$/);
    }
  });

  it('gives each series on the page its own section: name, size, a button and its latest three parts, newest first', () => {
    for (const section of home.querySelectorAll('#series .series')) {
      expect(section.querySelector('h2')?.text).toBeTruthy();
      expect(section.querySelector('.series-meta')?.text).toMatch(/^\d+ parts · \d+ min$/);
      const cta = section.querySelector('a.pill')!;
      expect(cta.text.trim()).toBe('Read the series');
      const id = cta.getAttribute('href')!.split('/').at(-2);
      const parts = section.querySelectorAll('a.idea');
      const latest = published('writing').filter((p) => p.data.series === id).sort((a, b) => b.data.part - a.data.part).slice(0, 3);
      expect(parts.map((p) => p.getAttribute('href'))).toEqual(latest.map((p) => `${BASE}${p.route}`));
      for (const p of parts) expect(p.querySelector('.idea-meta')?.text).toMatch(/^\d+ min$/);
    }
  });

  it('shows only the series ticked for the home page', () => {
    const dir = 'src/content/series';
    const posts = published('writing');
    const ticked = readdirSync(dir)
      .filter((file) => parseFrontmatter(readFileSync(`${dir}/${file}`, 'utf8')).frontmatter.featured)
      .map((file) => file.replace(/\.md$/, ''))
      .filter((id) => posts.filter((p) => p.data.series === id).length >= 3);
    const shown = home.querySelectorAll('#series .series a.pill').map((a) => a.getAttribute('href'));
    expect(shown.sort()).toEqual(ticked.map((id) => `${BASE}/writing/${id}/`).sort());
  });

  it('shows the cover on every card as a decorative picture', () => {
    const cards = home.querySelectorAll('a.idea');
    expect(cards.length).toBeGreaterThan(3);
    for (const card of cards) expect(card.querySelector('.post-art img')?.getAttribute('alt')).toBe('');
  });

  it('draws the pixel field beside the title with a text alternative', () => {
    const field = home.querySelector('#hero [data-pf]')!;
    expect(field.getAttribute('role')).toBe('img');
    expect(field.getAttribute('aria-label')).toMatch(/spark/);
    expect(field.querySelector('[data-pf-sq]')).toBeNull();
    expect(home.querySelector('#hero [data-hero-sq]')?.getAttribute('aria-hidden')).toBe('true');
    expect(home.querySelector('#hero [data-hero-dot]')?.text).toBe('.');
  });

  it('features one project as a card with year, short title, tags and a case study pill', () => {
    const section = home.querySelector('#projects')!;
    expect(section.querySelector('.sec-top h2')?.text).toBe('Featured project');
    const all = section.querySelector('.sec-top a');
    expect(all?.text.trim()).toBe('All projects');
    expect(all?.getAttribute('href')).toBe(`${BASE}/projects/`);
    const cards = section.querySelectorAll('a.feat');
    expect(cards).toHaveLength(1);
    const card = cards[0];
    expect(card.getAttribute('href')).toMatch(new RegExp(`^${BASE}/projects/[^/]+/$`));
    expect(card.querySelector('.feat-meta')?.text).toMatch(/^\d{4}/);
    expect(card.querySelector('h3')?.text).toBeTruthy();
    expect(card.querySelector('.feat-desc')?.text).toBeTruthy();
    const tags = card.querySelectorAll('.tags .tag');
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.length).toBeLessThanOrEqual(4);
    expect(card.querySelector('.feat-cta')?.text.trim()).toBe('View case study');
    expect(section.querySelectorAll('.proj-rows')).toHaveLength(0);
    expect(section.toString()).not.toMatch(/[→↗←]/);
  });

  it('ends with the latest notes as cards', () => {
    const section = home.querySelector('#notes')!;
    expect(section.querySelector('h2')?.text).toBe('Notes');
    const all = section.querySelector('.sec-top a');
    expect(all?.text.trim()).toBe('All notes');
    expect(all?.getAttribute('href')).toBe(`${BASE}/notes/`);
    const cards = section.querySelectorAll('a.note-card');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(3);
    for (const card of cards) expect(card.getAttribute('href')).toMatch(new RegExp(`^${BASE}/notes/[^/]+/$`));
  });
});
