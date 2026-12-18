import { sBox, sLine, withAlpha } from "@/scenes/kit";
import { lazyOf } from "@/scenes/stage/prepare";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/**
 * a grid of square cells laid over a plane, in which the cells that hold a piece of a figure are filled: the picture of counting boxes. the figure is a rule
 * `hit` that says whether a cell, given by its corners in numbers, holds a piece of it. the side of a cell is a value of the item, so it can be set by an act or
 * a cue and the grid refines in front of the reader; the cells that hold the figure at each side are worked out once and kept
 */
export type Hit = (x0: number, y0: number, x1: number, y1: number) => boolean;

// a grid finer than this many cells is not drawn (it is a wash of lines), and its cells are not counted
export const MOST_CELLS = 16384;
const LINE_WEIGHT = 1;
const FILL_ALPHA = 0.35;
// two sides that differ by less than this are the same side
const SAME = 1e-9;

type CellProps = "x0" | "y0" | "x1" | "y1" | "size";

/** the cells of a plane of this range and side, as columns and rows; none for a side that is no side or makes more than `MOST_CELLS` cells */
export function gridOf(range: PlaneSpec, size: number): { cols: number; rows: number } | null {
  if (!(size > 0)) return null;
  const [cols, rows] = [Math.ceil((range.xMax - range.xMin) / size - SAME), Math.ceil((range.yMax - range.yMin) / size - SAME)];
  return cols * rows > MOST_CELLS ? null : { cols, rows };
}

/** the figure's cells at each side, kept: `cells(size)` is the flat list of the cells that hold it, each as column and row from the lower left corner of the range */
export function counterOf(range: PlaneSpec, hit: Hit) {
  const kept = new Map<string, number[]>();
  const cells = (size: number): number[] => {
    const key = size.toPrecision(9);
    const known = kept.get(key);
    if (known) return known;
    const grid = gridOf(range, size);
    const found: number[] = [];
    if (grid) {
      for (let j = 0; j < grid.rows; j += 1) {
        for (let i = 0; i < grid.cols; i += 1) {
          const [x0, y0] = [range.xMin + i * size, range.yMin + j * size];
          if (hit(x0, y0, x0 + size, y0 + size)) found.push(i, j);
        }
      }
    }
    kept.set(key, found);
    return found;
  };
  return { cells, count: (size: number): number => cells(size).length / 2, worked: () => kept.size };
}

export type Counter = ReturnType<typeof counterOf>;

/** the grid item: the cells of the side its value `size` gives over the plane box its corners give, the cells that hold the figure filled in the tone */
export const cellsOf = (range: PlaneSpec, counter: Counter, fill: () => string, line: () => string): CustomItem<CellProps> => {
  const parts = (p: Record<CellProps, number>) => {
    const grid = gridOf(range, p.size);
    if (!grid) return null;
    const [sx, sy] = [(p.x1 - p.x0) / (range.xMax - range.xMin), (p.y1 - p.y0) / (range.yMax - range.yMin)];
    return { grid, w: p.size * sx, h: p.size * sy };
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "size"],
    draw: ({ pen, st }: Ctx, p: Record<CellProps, number>) => {
      const own = parts(p);
      if (!own) return;
      const cells = counter.cells(p.size);
      // the cells at the top and at the right end are cut where the plane ends
      const cut = (a: number, w: number, end: number) => Math.min(end, a + w);
      withAlpha(pen, FILL_ALPHA, () => {
        for (let k = 0; k < cells.length; k += 2) {
          const [x, y] = [p.x0 + cells[k] * own.w, p.y0 + cells[k + 1] * own.h];
          sBox(pen, st, x, y, cut(x, own.w, p.x1), cut(y, own.h, p.y1), fill());
        }
      });
      for (let i = 0; i <= own.grid.cols; i += 1) sLine(pen, st, [[Math.min(p.x1, p.x0 + i * own.w), p.y0], [Math.min(p.x1, p.x0 + i * own.w), p.y1]], line(), LINE_WEIGHT);
      for (let j = 0; j <= own.grid.rows; j += 1) sLine(pen, st, [[p.x0, Math.min(p.y1, p.y0 + j * own.h)], [p.x1, Math.min(p.y1, p.y0 + j * own.h)]], line(), LINE_WEIGHT);
    },
    // the grid declares the whole plane it lies over, which holds every line and every cell inside it; an outline alone would leave them to the check of layout as nobody's
    marks: (_ctx: Ctx, p: Record<CellProps, number>): Mark[] => (parts(p) ? [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }] : []),
  };
};

export type Cells = {
  /** the item of the grid */
  grid: string;
  /** how many cells hold the figure at a side, the number a counter shows; it follows the picture through a link: `link(counter, "value", (read) => cells.count(read.value(cells.grid, "size")))` */
  count: (size: number) => number;
};

/**
 * the grid of cells over a plane box. `size` is the side of a cell in numbers at the start; the act `act` sets it. `sizes` are the sides the grid will have, whose
 * cells are worked out ahead of the reader, one step before this one, so a fine grid does not stop the picture. `hit` says whether a cell holds a piece of the figure.
 * the counter of a figure is made once for it and given to every step, so the cells worked out for one step serve the next
 */
export function cellsOn(s: Sheet, box: Box, range: PlaneSpec, counter: Counter, size: number, o: Base & { act?: string; sizes?: number[]; fill?: Tone } = {}): Cells {
  const fill = o.fill ?? "one";
  const grid = s.use(`g_cells_${fill}_${counterKey(counter)}`, cellsOf(range, counter, ROLE_TONES[fill], ROLE_TONES.muted), { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, size }, o);
  if (o.act) s.act(o.act, (v) => ({ [grid]: { size: v } }));
  if (o.sizes) s.need(lazyOf(() => o.sizes?.forEach((side) => counter.cells(side))));
  return { grid, count: counter.count };
}

// a counter is named once, so the steps that give it get one item of grid
const KEYS = new WeakMap<Counter, number>();
let keyed = 0;
function counterKey(counter: Counter): number {
  const known = KEYS.get(counter);
  if (known !== undefined) return known;
  keyed += 1;
  KEYS.set(counter, keyed);
  return keyed;
}
