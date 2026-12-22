import { describe, expect, it } from 'vitest';
import { byDateDesc, groupByMonth, groupByYear, isCaseStudy, isVisible, latestOutsideSeries, neighbours, pickHome, postPath, seriesParts, topTags } from '../../src/lib/content';

const e = (date: string, extra: { draft?: boolean; featured?: boolean; id?: string } = {}) => ({
  id: extra.id ?? date,
  data: { date: new Date(date), draft: extra.draft, featured: extra.featured },
});

describe('isVisible', () => {
  it('hides drafts unless drafts are included', () => {
    expect(isVisible(e('2026-01-01', { draft: true }), false)).toBe(false);
    expect(isVisible(e('2026-01-01', { draft: true }), true)).toBe(true);
    expect(isVisible(e('2026-01-01'), false)).toBe(true);
  });
});

describe('byDateDesc', () => {
  it('sorts newest first', () => {
    const sorted = [e('2025-01-01'), e('2026-05-01'), e('2026-01-01')].sort(byDateDesc);
    expect(sorted.map((x) => x.id)).toEqual(['2026-05-01', '2026-01-01', '2025-01-01']);
  });
});

describe('pickHome', () => {
  it('puts featured first (newest first), then fills with newest non-featured', () => {
    const items = [
      e('2026-09-01', { id: 'new' }),
      e('2025-01-01', { id: 'old-featured', featured: true }),
      e('2026-08-01', { id: 'mid' }),
      e('2026-02-01', { id: 'featured', featured: true }),
    ];
    expect(pickHome(items, 3).map((x) => x.id)).toEqual(['featured', 'old-featured', 'new']);
  });

  it('returns fewer items when there are not enough, and [] for none', () => {
    expect(pickHome([e('2026-01-01')], 3)).toHaveLength(1);
    expect(pickHome([], 3)).toEqual([]);
  });
});

describe('latestOutsideSeries', () => {
  const p = (id: string, date: string, series?: string) => ({ id, data: { date: new Date(date), series } });
  const posts = [
    p('a', '2026-01-01'), p('c', '2026-03-01'), p('b', '2026-02-01'),
    p('m1', '2026-05-01', 'big'), p('m2', '2026-05-02', 'big'), p('m3', '2026-05-03', 'big'),
    p('s1', '2026-04-01', 'small'),
  ];

  it('leaves out series with 3 or more posts and keeps smaller ones, newest first', () => {
    expect(latestOutsideSeries(posts, 9).map((x) => x.id)).toEqual(['s1', 'c', 'b', 'a']);
  });

  it('caps the list at n', () => {
    expect(latestOutsideSeries(posts, 2).map((x) => x.id)).toEqual(['s1', 'c']);
  });
});

describe('groupByMonth', () => {
  it('groups newest month first with a "Mon YYYY" label, using UTC dates', () => {
    const groups = groupByMonth([e('2026-09-30'), e('2026-10-01'), e('2026-10-11'), e('2025-10-05')]);
    expect(groups.map((g) => g.label)).toEqual(['Oct 2026', 'Sep 2026', 'Oct 2025']);
    expect(groups[0].items.map((x) => x.id)).toEqual(['2026-10-11', '2026-10-01']);
  });
});

describe('groupByYear', () => {
  it('groups newest year first, items newest first, using the UTC year', () => {
    const groups = groupByYear([e('2025-12-31'), e('2026-01-01'), e('2026-03-01')]);
    expect(groups.map((g) => g.year)).toEqual([2026, 2025]);
    expect(groups[0].items.map((x) => x.id)).toEqual(['2026-03-01', '2026-01-01']);
  });
});

describe('neighbours', () => {
  const list = ['newest', 'middle', 'oldest'];
  it('returns the newer and older neighbours of an item in a newest-first list', () => {
    expect(neighbours(list, 1)).toEqual({ newer: 'newest', older: 'oldest' });
  });
  it('has no newer neighbour at the start and no older one at the end', () => {
    expect(neighbours(list, 0)).toEqual({ newer: undefined, older: 'middle' });
    expect(neighbours(list, 2)).toEqual({ newer: 'middle', older: undefined });
  });
});

describe('isCaseStudy', () => {
  it('is true when problem or outcome is set', () => {
    expect(isCaseStudy({ problem: 'x' })).toBe(true);
    expect(isCaseStudy({ outcome: 'y' })).toBe(true);
    expect(isCaseStudy({})).toBe(false);
    expect(isCaseStudy({ problem: '  \n', outcome: ' ' })).toBe(false);
  });
});

describe('topTags', () => {
  const t = (...tags: string[]) => ({ data: { tags } });
  it('ranks tags by how many entries use them, ties alphabetical, capped at n', () => {
    const items = [t('python', 'arch'), t('arch'), t('zeta', 'python'), t('arch', 'beta')];
    expect(topTags(items, 3)).toEqual(['arch', 'python', 'beta']);
  });
  it('returns fewer than n when there are fewer tags', () => {
    expect(topTags([t('a')], 10)).toEqual(['a']);
  });
});

describe('postPath', () => {
  it('nests series posts under the series slug', () => {
    expect(postPath({ id: 'strategy', data: { series: 'mingraph', part: 3 } })).toBe('/writing/mingraph/strategy/');
    expect(postPath({ id: 'loose-post', data: {} })).toBe('/writing/loose-post/');
  });
});

describe('seriesParts', () => {
  const post = (id: string, series?: string, part?: number) => ({ id, data: { series, part } });

  it('returns only that series, in part order, whatever the input order', () => {
    const posts = [post('c', 'mg', 3), post('x', 'other', 1), post('a', 'mg', 1), post('loose'), post('b', 'mg', 2)];
    expect(seriesParts(posts, 'mg').map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });

  it('throws when a series post has no part number', () => {
    expect(() => seriesParts([post('a', 'mg', 1), post('b', 'mg')], 'mg')).toThrow(/"b".*no part number/);
  });

  it('throws when two posts share a part number', () => {
    expect(() => seriesParts([post('a', 'mg', 2), post('b', 'mg', 2)], 'mg')).toThrow(/two posts as part 2/);
  });
});
