import { mulberry32 } from './pixel-field';

/**
 * One small picture per post, made from the hero's squares. The drawing is made by hand; the noise is
 * random but seeded from the post id, so it is the same on every build. A post without a drawing shows
 * only its noise. To add a drawing, add the post id to DRAWINGS.
 */
export type Square = { x: number; y: number; kind: 'draw' | 'noise' | 'insight'; /** Where the square starts before it settles, in SVG units and seconds. */ dx: number; dy: number; delay: number };
export type Drawing = { cols: number; rows: number; squares: Square[] };

type Kind = Square['kind'];
const ROWS = 20;

class Grid {
  cells = new Map<string, Kind>();
  constructor(readonly cols: number, readonly random: () => number, private ox = 0, private oy = 0) {}

  put(x: number, y: number, kind: Kind = 'draw') { this.cells.set(`${x + this.ox},${y + this.oy}`, kind); }
  /** Outline. */
  box(x: number, y: number, w: number, h: number, kind?: Kind) {
    this.line(x, y, x + w - 1, y, kind);
    this.line(x, y + h - 1, x + w - 1, y + h - 1, kind);
    this.line(x, y, x, y + h - 1, kind);
    this.line(x + w - 1, y, x + w - 1, y + h - 1, kind);
  }
  /** Both ends included. */
  line(x1: number, y1: number, x2: number, y2: number, kind?: Kind) {
    const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) || 1;
    for (let i = 0; i <= n; i++) this.put(Math.round(x1 + ((x2 - x1) * i) / n), Math.round(y1 + ((y2 - y1) * i) / n), kind);
  }
  /** Filled 2x2. */
  block(x: number, y: number, kind?: Kind) {
    this.line(x, y, x + 1, y, kind);
    this.line(x, y + 1, x + 1, y + 1, kind);
  }
  /** Fills empty cells at the given chance. */
  noise(chance: number, where: (x: number, y: number) => boolean) {
    for (let x = 0; x < this.cols; x++) for (let y = 0; y < ROWS; y++) {
      if (!this.cells.has(`${x},${y}`) && where(x, y) && this.random() < chance) this.cells.set(`${x},${y}`, 'noise');
    }
  }
}

type Recipe = { cols: number; draw: (g: Grid) => void; /** Shifts everything the drawing puts down. */ offset?: [number, number] };
/** Small centred drawings on a 12x12 area. */
const small = (draw: Recipe['draw']): Recipe => ({ cols: 26, offset: [7, 4], draw });

const DRAWINGS: Record<string, Recipe> = {
  // The connections break first.
  'come-out-of-building-spiral': { cols: 42, draw: (g) => {
    for (const x of [8, 18, 28]) g.box(x, 7, 6, 6);
    for (const x of [4, 14, 24, 34]) g.line(x, 10, x + 3, 10, 'insight');
    g.noise(0.05, (_, y) => y < 5 || y > 14);
  } },
  // One question, four builds, one kept.
  'making-vibecoding-fun-with-what-if': { cols: 30, draw: (g) => {
    g.box(5, 8, 4, 4);
    [3, 7, 12, 16].forEach((y, i) => {
      g.line(10, i < 2 ? 9 : 10, 15, y, 'noise');
      g.line(16, y, 20, y, 'noise');
      g.box(22, y - 1, 3, 3, i === 1 ? 'insight' : 'draw');
    });
  } },
  // A trace is only the spans that share an ID.
  'no-traces-first-lesson-in-llm-observability': { cols: 30, draw: (g) => {
    for (const [x, y] of [[5, 4], [14, 3], [22, 6], [10, 9], [18, 12], [6, 15], [24, 15]]) g.line(x, y, x + 1, y, 'insight');
    g.noise(0.075, (x, y) => x > 1 && x < 28 && y > 1 && y < 18);
  } },
  // Messy data, one checked way through, tidy data.
  'pydantic-validation-part-1': { cols: 42, draw: (g) => {
    g.line(20, 3, 20, 16);
    g.line(20, 9, 20, 10, 'insight');
    for (const x of [25, 29, 33]) g.block(x, 9);
    g.noise(0.16, (x, y) => x > 4 && x < 17 && y > 2 && y < 17);
  } },
  // They look the same and mean different things.
  'phase-0-oop-finally-clicked': small((g) => { g.box(1, 4, 4, 4); g.box(7, 4, 4, 4, 'insight'); }),
  // One call, three providers.
  'phase-1-abstraction-and-polymorphism': small((g) => {
    g.line(1, 6, 2, 6, 'insight');
    g.line(3, 6, 5, 6);
    g.line(5, 2, 5, 10);
    for (const y of [2, 6, 10]) g.line(5, y, 10, y);
  }),
  // The object guards its own rules.
  'phase-2-encapsulation': small((g) => { g.box(2, 2, 8, 8); g.block(5, 5, 'insight'); }),
  // Many tools, and the model picks one.
  'phase-3-strategy-tools-registry': small((g) => {
    for (const x of [1, 4, 7, 10]) for (const y of [1, 4, 7, 10]) g.block(x, y, x === 7 && y === 4 ? 'insight' : 'noise');
  }),
  // The history stays; only the last turns are sent.
  'phase-4-short-term-memory': small((g) => {
    for (const y of [1, 3, 5]) g.line(2, y, 9, y, 'noise');
    for (const y of [7, 9]) g.line(2, y, 9, y);
    for (const x of [0, 11]) g.line(x, 7, x, 9, 'insight');
  }),
  // A step that holds steps.
  'phase-5-composite-pattern-steps-llm-chains': small((g) => {
    g.box(0, 2, 12, 8);
    g.block(2, 5);
    g.block(5, 5, 'insight');
    g.block(8, 5);
  }),
  // The part is handed in from outside.
  'phase-6-di-and-rag': small((g) => {
    g.box(0, 2, 7, 8);
    g.line(6, 5, 6, 6, 'noise');
    for (const y of [5, 6]) g.line(8, y, 11, y, 'insight');
  }),
  // A loop, and the state it is in now.
  'phase-7-state-pattern-and-agent-loop': small((g) => {
    for (const y of [1, 10]) g.line(4, y, 7, y);
    for (const x of [1, 10]) g.line(x, 4, x, 7);
    for (const [x, y] of [[2, 3], [3, 2], [8, 2], [9, 3], [2, 8], [3, 9], [8, 9], [9, 8]]) g.put(x, y);
    g.line(10, 5, 10, 6, 'insight');
  }),
};

const NOISE_ONLY: Recipe = { cols: 30, draw: (g) => g.noise(0.09, (x, y) => x > 1 && x < 28 && y > 1 && y < 18) };

const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

export const hasDrawing = (id: string): boolean => Object.hasOwn(DRAWINGS, id);

export function ideaDrawing(id: string): Drawing {
  const recipe = hasDrawing(id) ? DRAWINGS[id] : NOISE_ONLY;
  const random = mulberry32(hash(id));
  const grid = new Grid(recipe.cols, random, ...(recipe.offset ?? [0, 0]));
  recipe.draw(grid);
  const squares = [...grid.cells].map(([key, kind]) => {
    const [x, y] = key.split(',').map(Number);
    return { x, y, kind, dx: Math.round((random() - 0.5) * 110), dy: Math.round((random() - 0.5) * 110), delay: Math.round(random() * 35) / 100 };
  });
  return { cols: recipe.cols, rows: ROWS, squares };
}
