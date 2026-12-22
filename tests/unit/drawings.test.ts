import { describe, expect, it } from 'vitest';
import { hasDrawing, ideaDrawing } from '../../src/lib/drawings';

const IDS = [
  'come-out-of-building-spiral', 'making-vibecoding-fun-with-what-if', 'no-traces-first-lesson-in-llm-observability', 'pydantic-validation-part-1',
  'phase-0-oop-finally-clicked', 'phase-1-abstraction-and-polymorphism', 'phase-2-encapsulation', 'phase-3-strategy-tools-registry',
  'phase-4-short-term-memory', 'phase-5-composite-pattern-steps-llm-chains', 'phase-6-di-and-rag', 'phase-7-state-pattern-and-agent-loop',
];

describe('ideaDrawing', () => {
  it.each(IDS)('%s has a drawing with an insight, inside its grid, one square per cell', (id) => {
    const d = ideaDrawing(id);
    expect(hasDrawing(id)).toBe(true);
    expect(d.squares.some((s) => s.kind === 'insight')).toBe(true);
    for (const s of d.squares) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThan(d.cols);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeLessThan(d.rows);
    }
    expect(new Set(d.squares.map((s) => `${s.x},${s.y}`)).size).toBe(d.squares.length);
  });

  it('is identical on every call', () => {
    expect(ideaDrawing(IDS[0])).toEqual(ideaDrawing(IDS[0]));
  });

  it('gives a post without a drawing its own noise only', () => {
    const a = ideaDrawing('brand-new-post');
    expect(hasDrawing('brand-new-post')).toBe(false);
    expect(a.squares.length).toBeGreaterThan(10);
    expect(a.squares.every((s) => s.kind === 'noise')).toBe(true);
    expect(a.squares).not.toEqual(ideaDrawing('another-new-post').squares);
  });
});
