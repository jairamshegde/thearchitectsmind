import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFrontmatter } from '@astrojs/markdown-remark';
import { parse, type HTMLElement } from 'node-html-parser';
import { SITE } from '../../src/site.config';

export const DIST = join(process.cwd(), 'dist');
export const BASE = SITE.base.replace(/\/$/, '');

function fileFor(route: string): string {
  const clean = route.replace(/^\/+|\/+$/g, '');
  if (clean === '') return join(DIST, 'index.html');
  if (clean.endsWith('.html') || clean.endsWith('.yml')) return join(DIST, clean);
  return join(DIST, clean, 'index.html');
}

/** True when `astro build` produced this route (route is site-relative, without the base). */
export function built(route: string): boolean {
  return existsSync(fileFor(route));
}

/** Parsed HTML for a built route, e.g. page('/writing/mingraph/phase-0-oop-finally-clicked/'). */
export function page(route: string): HTMLElement {
  const file = fileFor(route);
  if (!existsSync(file)) throw new Error(`Route not built: ${route} (${file})`);
  // node-html-parser keeps <pre> contents as raw text by default; parse them so code lines are queryable.
  return parse(readFileSync(file, 'utf8'), { blockTextElements: { script: true, noscript: true, style: true } });
}

/** Raw text of a built file, e.g. raw('/admin/config.yml'). */
export function raw(route: string): string {
  return readFileSync(fileFor(route), 'utf8');
}

/** Published entries read from their own files, so tests follow CMS renames and edits. */
export function published(dir: 'projects' | 'writing') {
  const root = join(process.cwd(), 'src/content', dir);
  return readdirSync(root)
    .filter((id) => existsSync(join(root, id, 'index.md')))
    .map((id) => {
      const { frontmatter: data, content } = parseFrontmatter(readFileSync(join(root, id, 'index.md'), 'utf8'));
      return { route: `/${[dir, data.series, id].filter(Boolean).join('/')}/`, data, content };
    })
    .filter((e) => !e.data.draft);
}
