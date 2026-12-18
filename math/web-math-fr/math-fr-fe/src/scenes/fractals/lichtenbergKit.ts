import { sLine } from "@/scenes/kit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { numberOf } from "@/scenes/stage/items";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { plainTo } from "@/scenes/stage/plain";
import { canvasSurface, rasterOf } from "@/scenes/stage/raster";
import type { Surface } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Book, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { BLOCK, SETTLED, TRAIL_BLOCK, burnOnce, candidatesOf, levelPieces, potentialAfter, rollsOf, settledPotential, trackOf, trailAt } from "@/systems/breakdown";
import type { Candidate, Piece, Trail } from "@/systems/breakdown";

/**
 * the parts of the chapter on dielectric breakdown that both halves of it use, and that the shared builder does not know: the block of cells (the cells tinted by their potential, the burnt ones
 * and the two plates marked), the numbers that stand in its cells and follow the averaging, the lines of equal potential, a branching figure drawn from a trail, the strip of the lottery with
 * its shares and its pointer, and the layer that draws a trail of hundreds of cells. every text on these pictures is made by the sheet, not by an item. the second half of the chapter
 * (`lichtenbergB.ts`) takes them from here and writes none of its own that these already are
 */

export { heightOf, nameGap, widthOf };

/** the place of a part of the field on the wide and on the narrow stage, in percent: `[x0, x1, y0, y1]`, x from the left and y from the top */
export type Where = { wide: Frame; narrow: Frame };
export const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);

/** the block of cells: on a wide stage at the left with its room for numbers at the right, on a phone over the whole width less the room of the labels, at the top */
export const GRID_AT: Where = { wide: [6, 46, 8, 92], narrow: [1, 85.5, 2, 56] };
/** the room beside the block on a wide stage and under it on a phone: the cross of step `average`, the strip of the lottery, the formula */
export const SIDE_AT: Where = { wide: [52, 98, 8, 92], narrow: [4, 96, 58, 99] };

// --- the story of the first ten steps: the cells that burn, the lottery's rolls ---

/** the cells burnt in the pictures of the story: the one where the spark starts, and two more that the lottery at the power 1 picks with a seed, in a line down from the plate */
export const STORY_ETA = 1;
export const STORY_SEED = 5;
export const STORY_TRACK: readonly number[] = trackOf(2, STORY_ETA, STORY_SEED);
/** how many of the cells of the track are burnt on a short and on a long track */
export const SHORT = 1;
export const LONG = STORY_TRACK.length;
export const trackFor = (burnt: number): readonly number[] => STORY_TRACK.slice(0, Math.max(SHORT, Math.min(LONG, Math.round(burnt))));

/** the rolls of the button of the lottery: the same at every opening of the page; the first of them is the first draw */
export const DRAW_SEED = 105;
export const ROLLS: readonly number[] = rollsOf(DRAW_SEED, 24);

/** the candidates of the long track at the power 1, settled, and the one that each roll of the lottery picks */
export const storyCandidates = (eta: number = STORY_ETA): Candidate[] => candidatesOf(STORY_TRACK, settledPotential(STORY_TRACK), eta);

// --- the geometry of the block on a stage ---

export type Grid = {
  box: Box;
  /** the width and the height of a cell */
  cw: number;
  ch: number;
  /** the centre of a cell from its row and column */
  at: (row: number, col: number) => Point;
  /** the box of a cell */
  cell: (row: number, col: number) => Box;
};

/** the grid of cells in a box: the box is cut into the rows and columns of the block */
export function gridIn(box: Box, rows: number = BLOCK.rows, cols: number = BLOCK.cols): Grid {
  const [cw, ch] = [(box.x1 - box.x0) / cols, (box.y1 - box.y0) / rows];
  const cell = (row: number, col: number): Box => ({ x0: box.x0 + col * cw, y0: box.y1 - (row + 1) * ch, x1: box.x0 + (col + 1) * cw, y1: box.y1 - row * ch });
  return { box, cw, ch, at: (row, col) => [box.x0 + (col + 0.5) * cw, box.y1 - (row + 0.5) * ch], cell };
}

/** the block of the story on this stage */
export const storyGrid = (s: Sheet): Grid => gridIn(boxOf(s, GRID_AT));

/**
 * the word of a label that names something of the block, set beside the block at the height `y` (left-aligned at its right, where a wide stage has the room and a phone has it for a short
 * word), or under the block, centred, on a phone for a long word; `under` is the same as beside on a wide stage
 */
export function nameBeside(s: Sheet, grid: Grid, id: string, y: number, where: "right" | "under" = "right", share = 0.5): string {
  const gap = nameGap(s);
  // the label is centred on both stages, at the middle of the room it takes; under the block, `share` is how far along its width the middle of the label stands
  if (where === "right" || !s.narrow) return s.label(id, grid.box.x1 + 2 * gap + widthOf(s, s.book.word(id), "label") / 2, y, { align: "center", tone: "muted" });
  return s.label(id, grid.box.x0 + share * (grid.box.x1 - grid.box.x0), grid.box.y0 - 2 * gap - heightOf(s, "label") / 2, { align: "center", tone: "muted" });
}

// --- the block of cells ---

export type BlockProps = "x0" | "y0" | "x1" | "y1" | "rounds" | "burnt" | "tint";

const FILL = { plate: 0.5, far: 0.14, burnt: 0.9, tint: 0.6 };
const LINE = 1;

/** the bytes of a colour as the canvas reads it, so any colour the theme gives is turned into the bytes of a bitmap; black where there is no canvas to ask */
function bytesOf(colour: string): [number, number, number] {
  if (typeof document === "undefined") return [0, 0, 0];
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [0, 0, 0];
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

/** the bitmap of the fills of the block, one pixel to a cell, row 0 at the top: the plate, the far edge, the burnt cells and, with `tint`, the others by their potential */
function fillBytes(burnt: readonly number[], rounds: number, tint: boolean): Uint8ClampedArray {
  const cells = new Uint8ClampedArray(BLOCK.rows * BLOCK.cols * 4);
  const phi = potentialAfter(burnt, rounds);
  const gone = new Set(burnt);
  const [one, two, ink] = [bytesOf(ROLE_TONES.one()), bytesOf(ROLE_TONES.two()), bytesOf(ROLE_TONES.ink())];
  const put = (cell: number, [r, g, b]: [number, number, number], alpha: number): void => cells.set([r, g, b, Math.round(255 * alpha)], cell * 4);
  for (let cell = 0; cell < BLOCK.rows * BLOCK.cols; cell += 1) {
    const row = Math.floor(cell / BLOCK.cols);
    if (gone.has(cell)) put(cell, two, FILL.burnt);
    else if (row === 0) put(cell, ink, FILL.plate);
    else if (row === BLOCK.rows - 1) put(cell, ink, FILL.far);
    else if (tint) put(cell, one, FILL.tint * phi[cell]);
  }
  return cells;
}

/** the bitmap of the block and what it was made for; one for the page, since the block stands once on a step */
const fills: { key: string; surface: Surface | null } = { key: "", surface: null };

/**
 * the block of cells in the box its pose gives: the plate at the top (row 0) and the far edge (the last row) marked, the cells of `track` burnt in the colour of the second role, and with `tint`
 * the other cells tinted by their potential after `rounds` rounds of averaging, in the colour of the first role. `burnt` is how many cells of the track are burnt. the lines are its mark
 */
export const blockOf = (track: (burnt: number) => readonly number[]): CustomItem<BlockProps> => {
  const parts = (p: Record<BlockProps, number>) => {
    const [cw, ch] = [(p.x1 - p.x0) / BLOCK.cols, (p.y1 - p.y0) / BLOCK.rows];
    return { cw, ch, burnt: track(p.burnt) };
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "rounds", "burnt", "tint"],
    defaults: { rounds: 0, burnt: SHORT, tint: 0 },
    draw: ({ pen, st }: Ctx, p: Record<BlockProps, number>) => {
      const { burnt } = parts(p);
      // the fills are one small bitmap of a pixel to a cell, stretched over the box, so they are no shapes the layout has to know; it is made again only when what it shows changes
      const key = [p.tint >= 0.5 ? 1 : 0, burnt.join("."), Math.round(p.rounds), ROLE_TONES.one(), ROLE_TONES.two(), ROLE_TONES.ink()].join("|");
      if (key !== fills.key || !fills.surface) {
        fills.key = key;
        fills.surface ??= canvasSurface(BLOCK.cols, BLOCK.rows);
        fills.surface?.put(fillBytes(burnt, p.rounds, p.tint >= 0.5));
      }
      if (fills.surface) {
        const [left, right] = [Math.min(st.px(p.x0), st.px(p.x1)), Math.max(st.px(p.x0), st.px(p.x1))];
        const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
        pen.ctx.imageSmoothingEnabled = false;
        pen.ctx.drawImage(fills.surface.image, left, top, right - left, bottom - top);
      }
      for (const line of linesOf(p)) sLine(pen, st, line, ROLE_TONES.muted(), LINE);
    },
    // the lines of the grid keep a label out of the block, as the plane's own box does
    marks: ({ st }: Ctx, p: Record<BlockProps, number>): Mark[] => linesOf(p).map((pts): Mark => ({ pts, r: half(st, LINE) })),
  };
};

/** the lines of the grid of the block in the box a pose gives: the columns and the rows, the outer ones the outline */
function linesOf(p: { x0: number; y0: number; x1: number; y1: number }): [number, number][][] {
  const [cw, ch] = [(p.x1 - p.x0) / BLOCK.cols, (p.y1 - p.y0) / BLOCK.rows];
  return [
    ...Array.from({ length: BLOCK.cols + 1 }, (_, col): [number, number][] => [[p.x0 + col * cw, p.y0], [p.x0 + col * cw, p.y1]]),
    ...Array.from({ length: BLOCK.rows + 1 }, (_, row): [number, number][] => [[p.x0, p.y1 - row * ch], [p.x1, p.y1 - row * ch]]),
  ];
}

/**
 * what the block and its lines of equal potential draw on a stage, as marks a label or a number keeps clear of: the lines of the grid, and the lines of equal potential of the cells with
 * `burnt` cells of the track burnt, after `rounds` rounds of averaging. `s.room` knows the items of the sheet but not the lines these two custom items draw, so a number put beside an arrow gets them here
 */
export function drawnMarks(grid: Grid, burnt: number, rounds: number = SETTLED, withLevels = true): Mark[] {
  const marks: Mark[] = linesOf(grid.box).map((pts): Mark => ({ pts, r: DRAWN_R }));
  if (!withLevels) return marks;
  const phi = potentialAfter(trackFor(burnt), rounds);
  for (const { pieces } of levelPieces(phi, BLOCK, LEVELS)) {
    for (const [u0, v0, u1, v1] of pieces) marks.push({ pts: [[grid.box.x0 + u0 * grid.cw, grid.box.y1 - v0 * grid.ch], [grid.box.x0 + u1 * grid.cw, grid.box.y1 - v1 * grid.ch]], r: DRAWN_R });
  }
  return marks;
}
const DRAWN_R = 0.3;

/** the name of the item of the block, the same on every step that shows it, so it stays where it stands */
export const BLOCK_ITEM = "g_block";
export const STORY_BLOCK = blockOf(trackFor);

/** the block of the story put on a sheet: `rounds` rounds of averaging, `burnt` cells of the track burnt, the cells tinted when `tint` */
export function putBlock(s: Sheet, grid: Grid, o: { rounds?: number; burnt?: number; tint?: boolean } = {}): string {
  const { box } = grid;
  return s.use(BLOCK_ITEM, STORY_BLOCK, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, rounds: o.rounds ?? 0, burnt: o.burnt ?? SHORT, tint: o.tint ? 1 : 0 });
}

// --- the numbers that stand in the cells ---

const linked = new WeakMap<Book, Set<string>>();

/** the number in a cell: the potential of the cell after the rounds of averaging of the block, as the picture of the block holds them; the same item on every step that shows it */
export function cellNumber(s: Sheet, grid: Grid, cell: number): string {
  const [row, col] = [Math.floor(cell / BLOCK.cols), cell % BLOCK.cols];
  const [x, y] = grid.at(row, col);
  const name = `g_cell_${cell}`;
  const start = potentialAfter(trackFor(SHORT), 0)[cell];
  s.use(name, numberOf(ROLE_TONES.ink, "center", (v) => plainTo(v, 2)), { x, y, value: start });
  const done = linked.get(s.book) ?? new Set<string>();
  linked.set(s.book, done);
  if (!s.narrow && !done.has(name)) {
    done.add(name);
    s.link(name, "value", (read: Read<Items>) => potentialAfter(trackFor(read.value(BLOCK_ITEM, "burnt")), read.value(BLOCK_ITEM, "rounds"))[cell]);
  }
  return name;
}

// --- the lines of equal potential ---

export const LEVELS = [0.2, 0.4, 0.6, 0.8] as const;
export type LevelProps = "x0" | "y0" | "x1" | "y1" | "rounds" | "burnt";
const LEVEL_WEIGHT = 1.5;

/** the lines of equal potential of the block at `LEVELS`, in the box its pose gives, after the rounds of averaging with the cells of the track burnt; the lines are its marks */
export const levelsOf = (track: (burnt: number) => readonly number[]): CustomItem<LevelProps> => {
  const runs = (p: Record<LevelProps, number>): Point[][] => {
    const [cw, ch] = [(p.x1 - p.x0) / BLOCK.cols, (p.y1 - p.y0) / BLOCK.rows];
    const phi = potentialAfter(track(p.burnt), p.rounds);
    return levelPieces(phi, BLOCK, LEVELS).flatMap((l) => l.pieces.map(([u0, v0, u1, v1]): Point[] => [[p.x0 + u0 * cw, p.y1 - v0 * ch], [p.x0 + u1 * cw, p.y1 - v1 * ch]]));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "rounds", "burnt"],
    defaults: { rounds: 0, burnt: SHORT },
    draw: ({ pen, st }: Ctx, p: Record<LevelProps, number>) => {
      for (const run of runs(p)) sLine(pen, st, run as [number, number][], ROLE_TONES.ink(), LEVEL_WEIGHT);
    },
    marks: ({ st }: Ctx, p: Record<LevelProps, number>): Mark[] => runs(p).map((pts): Mark => ({ pts, r: half(st, LEVEL_WEIGHT) })),
  };
};
export const LEVELS_ITEM = "g_levels";
export const STORY_LEVELS = levelsOf(trackFor);

/** the lines of equal potential of the story put on a sheet over the block, with the same rounds and the same burnt cells as the block */
export function putLevels(s: Sheet, grid: Grid, o: { rounds: number; burnt: number }): string {
  const { box } = grid;
  return s.use(LEVELS_ITEM, STORY_LEVELS, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, rounds: o.rounds, burnt: o.burnt });
}

// --- a trail drawn as a branching figure ---

export type FigureProps = "x0" | "y0" | "x1";

/** the pieces of a figure in units of a cell from its top left corner, drawn from (`x0`, `y0`) at its lower left, `x1 - x0` wide: its unit is the width of the block it grew in over its columns */
export const figureOf = (pieces: readonly Piece[], cols: number, rows: number, colour: () => string, weight: number): CustomItem<FigureProps> => {
  const runs = (p: Record<FigureProps, number>): Point[][] => {
    const k = (p.x1 - p.x0) / cols;
    return pieces.map(([u0, v0, u1, v1]): Point[] => [[p.x0 + u0 * k, p.y0 + (rows - v0) * k], [p.x0 + u1 * k, p.y0 + (rows - v1) * k]]);
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1"],
    draw: ({ pen, st }: Ctx, p: Record<FigureProps, number>) => {
      for (const run of runs(p)) sLine(pen, st, run as [number, number][], colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<FigureProps, number>): Mark[] => runs(p).map((pts): Mark => ({ pts, r: half(st, weight) })),
  };
};

// --- the strip of the lottery ---

export type Strip = {
  /** the bars of the shares, one for each candidate in the order of `candidates` */
  bars: string[];
  /** where the share of each candidate starts and ends along the strip, as stage numbers */
  edges: { from: number; to: number }[];
  /** the stage x at the roll `u`, from 0 to 1 */
  at: (u: number) => number;
  /** the middle height of the strip */
  y: number;
};

/**
 * the strip of the lottery over a box: one bar for each candidate side by side, each as wide as its share of the box, so the widths are the shares. the bars are the tone `tone`; the strip
 * stands at the middle of the box's height and is `high` tall
 */
export function stripIn(s: Sheet, box: Box, found: readonly Candidate[], high: number, o: { tone?: "one" | "sky" | "two"; off?: boolean } = {}): Strip {
  const w = box.x1 - box.x0;
  const y = (box.y0 + box.y1) / 2;
  let from = box.x0;
  const edges = found.map((k) => {
    const part = { from, to: from + k.share * w };
    from = part.to;
    return part;
  });
  const bars = edges.map((e) => s.bar((e.from + e.to) / 2, y - high / 2, high, e.to - e.from, { tone: o.tone ?? "one", off: o.off }));
  return { bars, edges, at: (u) => box.x0 + u * w, y };
}

// --- a trail of hundreds of cells as a layer ---

/** the rows of the block that a trail of each power spreads over, from the plate down, with a few to spare: the layer is as tall as this */
export const TRAIL_ROWS = { 0: 28, 1: 64, 3: 182 } as const;
const layers = new Map<number, ReturnType<typeof makeTrailLayer>>();
function makeTrailLayer(eta: keyof typeof TRAIL_ROWS) {
  const [cols, rows] = [TRAIL_BLOCK.cols, TRAIL_ROWS[eta]];
  return rasterOf<Trail>({
    cols,
    rows,
    compute: () => trailAt(eta),
    colour: (trail, cells) => {
      const [r, g, b] = bytesOf(ROLE_TONES.one());
      for (const cell of trail.order) {
        const [row, col] = [Math.floor(cell / trail.cols), cell % trail.cols];
        if (row < rows) cells.set([r, g, b, 255], (row * cols + col) * 4);
      }
    },
    stamp: () => ROLE_TONES.one(),
  });
}

/** the layer of the trail at the power 0, 1 or 3 (600 cells, the seed chosen for it): the cells worked out once a step ahead, drawn as a bitmap under the items, as wide as the block (`TRAIL_BLOCK.cols` cells) and `TRAIL_ROWS` tall */
export function trailLayer(eta: keyof typeof TRAIL_ROWS) {
  const known = layers.get(eta);
  if (known) return known;
  const made = makeTrailLayer(eta);
  layers.set(eta, made);
  return made;
}

/** the cells burnt by one pick of the lottery, for a page or a test that shows a burn after a draw */
export { burnOnce };
