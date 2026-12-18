import { MUTED } from "@/lib/draw";
import { lerp, sLine, sText } from "@/scenes/kit";
import { titleSpots } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { clearance, fit, half, plateBox, roomOf, spaceOf } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Lazy } from "@/scenes/stage/prepare";
import { plain } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Box, Lay, Sheet } from "@/scenes/stage/sheet";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";

/**
 * the ready parts of the shared builder, which the steps of every chapter of the topic name and do not draw again: a graph with axes and numbers,
 * a curve, a table of values and a panel of them, stairs, titles at the ends of axes and lines of calculation. every text they draw has a declared box
 */

// the weight of the lines of axes and ticks, the length of a tick, the gaps of the numbers from the axes
const AXIS_W = 1;
const TICK = 0.9;
const NUM_GAP = 1.6;
const CURVE_SAMPLES = 40;
const LEAST_BELOW = 3;
const BELOW_PX = 15;

/** a graph: what its box stands for */
export type Range = { xMin?: number; xMax: number; yMin: number; yMax: number };
/**
 * the axes of a graph cross at the values `crossX` and `crossY`, which are 0 where the range holds 0 and the nearest end of the range where it does not, so an axis whose
 * range runs from 3 to 9 stands at its low end and not outside the box; a spec may name the crossing
 */
export type AxesSpec = Range & { xTicks: number[]; yTicks: number[]; xNumbers?: boolean; crossX?: number; crossY?: number };

/** the values at which the axes of a graph cross */
export const crossOf = (r: Range & { crossX?: number; crossY?: number }): Point => [
  r.crossX ?? Math.max(r.xMin ?? 0, Math.min(r.xMax, 0)),
  r.crossY ?? Math.max(r.yMin, Math.min(r.yMax, 0)),
];
type BoxProps = "x0" | "y0" | "x1" | "y1";
type Frame = Record<BoxProps, number>;

/** where the value v at the moment t stands in a graph box; `xMin` is 0 when the range leaves it out */
export const mapIn = (b: Frame, r: Range, t: number, v: number): Point => [
  b.x0 + ((t - (r.xMin ?? 0)) / (r.xMax - (r.xMin ?? 0))) * (b.x1 - b.x0),
  b.y0 + ((v - r.yMin) / (r.yMax - r.yMin)) * (b.y1 - b.y0),
];

/** the place of a moment and a value in a box, as a function of the two */
export const mapper =
  (box: Box, spec: Range) =>
  (t: number, v: number): Point =>
    mapIn(box, spec, t, v);

/** the box of a graph as the props of its item */
export const propsOf = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });

/** the declared box of a text, for the layout checks */
export const textMark = (ctx: Ctx, s: string, x: number, y: number, align: CanvasTextAlign): Mark => ({ box: plateBox(ctx.pen, ctx.st, s, { x, y, align }, sizeOf(ctx.st, "number")) });

type Text = { s: string; x: number; y: number; align: CanvasTextAlign };

/**
 * the marked values of an axis whose numbers do not touch: when the plates of neighbouring numbers (their margin and a gap included) would meet, only every
 * second is kept, or every third, and so on, counted from the end of the axis, which is the end the eye starts from. `apart` is the room two neighbouring
 * numbers need along the axis, from the middle of one to the middle of the next
 */
function keptTicks(values: number[], at: (v: number) => number, apart: (a: string, b: string) => number): number[] {
  const text = values.map((v) => plain(v));
  const keptBy = (every: number): number[] => values.map((_, i) => i).filter((i) => (values.length - 1 - i) % every === 0);
  const fits = (every: number): boolean => keptBy(every).every((i, k, kept) => k === 0 || Math.abs(at(values[i]) - at(values[kept[k - 1]])) >= apart(text[kept[k - 1]], text[i]));
  let every = 1;
  while (every < values.length && !fits(every)) every += 1;
  return keptBy(every).map((i) => values[i]);
}

function axesParts(ctx: Ctx, p: Frame, spec: AxesSpec): { lines: Point[][]; texts: Text[] } {
  const [crossX, crossY] = crossOf(spec);
  const [across, zero] = mapIn(p, spec, crossX, crossY);
  const below = fit(ctx.st, LEAST_BELOW, BELOW_PX);
  const lines: Point[][] = [[[p.x0, zero], [p.x1, zero]], [[across, p.y0], [across, p.y1]]];
  const texts: Text[] = [];
  const size = sizeOf(ctx.st, "number");
  const { gap, pad } = spaceOf(ctx.st);
  // the numbers of the time axis stand side by side: the plates of two neighbours keep a gap between them
  const wide = (s: string) => roomOf(ctx.pen, ctx.st, s, size).w;
  const along = (v: number) => mapIn(p, spec, v, 0)[0];
  const shownX = spec.xNumbers === false ? [] : keptTicks(spec.xTicks, along, (a, b) => (wide(a) + wide(b)) / 2 + 2 * pad + gap);
  for (const t of spec.xTicks) {
    const x = along(t);
    lines.push([[x, zero], [x, zero - TICK]]);
    if (shownX.includes(t)) texts.push({ s: plain(t), x, y: zero - below, align: "center" });
  }
  // the numbers of the vertical axis stand one over the other: the plates of two neighbours keep a gap between them
  const high = roomOf(ctx.pen, ctx.st, "0", size).h + 2 * pad + gap;
  const up = (v: number) => mapIn(p, spec, 0, v)[1];
  const shownY = keptTicks(spec.yTicks, up, () => high);
  for (const v of spec.yTicks) {
    const y = up(v);
    lines.push([[across, y], [across - TICK, y]]);
    if (shownY.includes(v)) texts.push({ s: plain(v), x: across - NUM_GAP, y, align: "right" });
  }
  return { lines, texts };
}

/** the two axes of a graph with a tick and a number at each marked value */
export const axesOf = (spec: AxesSpec): CustomItem<BoxProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: (ctx: Ctx, p: Record<BoxProps, number>) => {
    const { lines, texts } = axesParts(ctx, p, spec);
    for (const pts of lines) sLine(ctx.pen, ctx.st, pts, MUTED, AXIS_W);
    for (const t of texts) sText(ctx.pen, ctx.st, t.s, t.x, t.y, MUTED, t.align, sizeOf(ctx.st, "number"));
  },
  marks: (ctx: Ctx, p: Record<BoxProps, number>) => {
    const { lines, texts } = axesParts(ctx, p, spec);
    // the axes and their ticks are lines a tie may cross; their numbers are not
    return [...lines.map((pts): Mark => ({ pts, r: half(ctx.st, AXIS_W), through: true })), ...texts.map((t) => textMark(ctx, t.s, t.x, t.y, t.align))];
  },
});

/** the share of a morph that a value of `mix` reaches: the prop runs from 0 to this, so it takes a second */
export const MORPH = 60;

type CurveProps = BoxProps | "upTo" | "mix";

/** a curve of one function, or of two that the prop `mix` turns from the first into the second, drawn up to the moment `upTo` */
export const curveOf = (spec: Range, fns: ((t: number) => number)[], colour: () => string, weight: number): CustomItem<CurveProps> => {
  const points = (p: Record<CurveProps, number>): Point[] => {
    const k = Math.max(1, Math.ceil((CURVE_SAMPLES * p.upTo) / spec.xMax));
    const m = Math.max(0, Math.min(1, p.mix / MORPH));
    return Array.from({ length: k + 1 }, (_, i): Point => {
      const t = (p.upTo * i) / k;
      return mapIn(p, spec, t, fns.length > 1 ? lerp(fns[0](t), fns[1](t), m) : fns[0](t));
    });
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "upTo", "mix"],
    draw: ({ pen, st }: Ctx, p: Record<CurveProps, number>) => {
      if (p.upTo > 0) sLine(pen, st, points(p), colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<CurveProps, number>) => (p.upTo > 0 ? [{ pts: points(p), r: half(st, weight) }] : []),
  };
};

type TableProps = "x0" | "y0" | "dx" | "dy" | "show" | "data";

/** the cells of every table of the topic, worked out when first asked for; the pose of a table names its cells by their place in this list */
export const TABLES: Lazy<string[][]>[] = [];

/** a table of cells that the pose spaces; the cells of the first `show` columns are drawn, and `data` says which cells they are */
export const tableOf = (colour: () => string): CustomItem<TableProps> => {
  const shown = (p: Record<TableProps, number>) =>
    TABLES[Math.round(p.data)]().flatMap((row, r) => row.flatMap((s, c) => (c < p.show && s !== "" ? [{ s, x: p.x0 + c * p.dx, y: p.y0 - r * p.dy }] : [])));
  return {
    kind: "custom",
    props: ["x0", "y0", "dx", "dy", "show", "data"],
    draw: ({ pen, st }: Ctx, p: Record<TableProps, number>) => shown(p).forEach((t) => sText(pen, st, t.s, t.x, t.y, colour(), "center", sizeOf(st, "number"))),
    marks: (ctx: Ctx, p: Record<TableProps, number>) => shown(p).map((t) => textMark(ctx, t.s, t.x, t.y, "center")),
  };
};

/** the outline of the sums of a graph: the value taken at the start of each piece, or at its end */
export const stairsOf = (spec: Range, value: (t: number) => number, piece: number, end: boolean, colour: () => string): CustomItem<BoxProps> => {
  const outline = (p: Frame): Point[] => {
    const n = Math.round(spec.xMax / piece);
    const stairs = Array.from({ length: n }, (_, k): Point[] => {
      const v = value(end ? (k + 1) * piece : k * piece);
      return [mapIn(p, spec, k * piece, v), mapIn(p, spec, (k + 1) * piece, v)];
    }).flat();
    return [mapIn(p, spec, 0, 0), ...stairs, mapIn(p, spec, spec.xMax, 0)];
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => sLine(pen, st, outline(p), colour(), 1),
    marks: ({ st }: Ctx, p: Record<BoxProps, number>) => [{ pts: outline(p), r: half(st, 1) }],
  };
};

/** the titles of the axes: the quantity at the top of the vertical axis, the time under the numbers at the right end of the horizontal one, in the room the plot keeps for them */
export function titles(s: Sheet, b: Box, vertical: string, time?: string, own: { up?: number; down?: number; hide?: boolean } = {}): void {
  const spots = titleSpots(s.narrow);
  s.label(vertical, b.x0 + 1.5, b.y1 + (own.up ?? spots.up), { hide: own.hide });
  if (time) s.label(time, b.x1, b.y0 - (own.down ?? spots.down), { align: "right" });
}

// two lines of text stand at least this far apart, centre to centre, so the engine does not fade both
const LINES_WIDE = 6.5;
const LINES_NARROW = 10;

/** the lines of a calculation one under another from (x, y), each coming in its turn; in a grid of `cols` columns `dx` apart when asked */
export function calcLines(s: Sheet, lines: readonly string[], x: number, y: number, dy: number, at: number, gap: number, grid?: { cols: number; dx: number }): void {
  const step = Math.max(dy, s.narrow ? LINES_NARROW : LINES_WIDE);
  const cols = grid?.cols ?? 1;
  lines.forEach((text, k) => {
    s.lit(x + (k % cols) * (grid?.dx ?? 0), y - Math.floor(k / cols) * step, text, { at: at + k * gap });
  });
}

/** the height at which a curve stands over the stage place x, read from the box its axes hold in the picture */
export function onCurve(read: Read<Items>, axes: string, spec: AxesSpec, fn: (t: number) => number, x: number): number {
  const b = { x0: read.value(axes, "x0"), y0: read.value(axes, "y0"), x1: read.value(axes, "x1"), y1: read.value(axes, "y1") };
  const t = ((x - b.x0) / (b.x1 - b.x0)) * spec.xMax;
  return mapIn(b, spec, t, fn(t))[1];
}

// the grid of places looked at by `roomNear`: this many across and down
const NEAR_COLS = 18;
const NEAR_ROWS = 10;

/**
 * the centre of a box of this size that stands near a point and clear of lines, inside bounds: the free place nearest the one just right of the point and a
 * little below it; where there is none, the place that clears the lines most. `gap` is the clear space kept from every line. it is how a number that follows a
 * point finds its place beside it, over the curve and the tangent the point stands on
 */
export function roomNear(at: Point, size: { w: number; h: number }, bounds: Box, lines: Point[][], gap: number): Point {
  const [w, h] = [size.w, size.h];
  const wanted: Point = [at[0] + w / 2 + gap, at[1] - h / 2 - gap];
  const [xs, ys] = [Math.max(0, bounds.x1 - bounds.x0 - w), Math.max(0, bounds.y1 - bounds.y0 - h)];
  type Try = { at: Point; room: number; away: number };
  // a free place beats one that is not; of two free places the nearer to the wanted one wins, of two that are not the one that clears more
  const better = (a: Try, b: Try | null): boolean => {
    if (!b) return true;
    const [free, other] = [a.room >= gap, b.room >= gap];
    return free !== other ? free : free ? a.away < b.away : a.room > b.room;
  };
  let best: Try | null = null;
  for (let j = 0; j <= NEAR_ROWS; j += 1) {
    for (let i = 0; i <= NEAR_COLS; i += 1) {
      const c: Point = [bounds.x0 + w / 2 + (xs * i) / NEAR_COLS, bounds.y0 + h / 2 + (ys * j) / NEAR_ROWS];
      const box: Box = { x0: c[0] - w / 2, y0: c[1] - h / 2, x1: c[0] + w / 2, y1: c[1] + h / 2 };
      const found: Try = { at: c, room: Math.min(Infinity, ...lines.map((pts) => clearance(box, { pts, r: 0 }))), away: Math.hypot(c[0] - wanted[0], c[1] - wanted[1]) };
      if (better(found, best)) best = found;
    }
  }
  return best === null ? wanted : (best as Try).at;
}

/** the box of the graph that takes the whole width, for steps that have nothing beside it */
export function wideChart(lay: Lay): Box {
  return lay.narrow ? { x0: 18, y0: 30, x1: 94, y1: 86 } : { x0: 13, y0: 14, x1: 118, y1: 60 };
}

/** the tables by the tone of their cells: one item for each, whose cells the pose names */
export const TABLE: Record<Tone, ReturnType<typeof tableOf>> = {
  ink: tableOf(ROLE_TONES.ink),
  muted: tableOf(ROLE_TONES.muted),
  one: tableOf(ROLE_TONES.one),
  two: tableOf(ROLE_TONES.two),
  sky: tableOf(ROLE_TONES.sky),
};

/** the place in the list of tables of the cells of one table of a step, which the step prepares ahead of the reader */
export function tableData(s: Sheet, cells: () => string[][]): number {
  const data = lazyOf(cells);
  TABLES.push(data);
  s.need(data);
  return TABLES.length - 1;
}

// the columns of a row that stands at once
const COLUMNS_ALL = 99;
const SHOW_OVER = 0.05;

/** a line of values that come in by columns at the given times, or stand at once without times */
export function valueRow(s: Sheet, cells: () => string[], x0: number, y: number, dx: number, tone: Tone, times?: number[]): string {
  const name = s.own(`table_${tone}`, TABLE[tone], { x0, y0: y, dx, dy: 0, show: times ? 0 : COLUMNS_ALL, data: tableData(s, () => [cells()]) });
  times?.forEach((at, k) => s.cue(name, "show", k + 1, at, SHOW_OVER));
  return name;
}

export type Quantity = { head: string; rows: { cells: () => string[]; tone: Tone; times?: number[] }[] };

// the room a quantity of a table takes: the gap between two lines and between two quantities, on the wide stage and on a phone
const LINE_WIDE = 5.2;
const LINE_NARROW = 5.6;
const BLOCK_GAP_WIDE = 1.4;
const BLOCK_GAP_NARROW = 0;
const VALUES_LEFT_WIDE = 6;
const VALUES_LEFT_NARROW = 12;
const COLUMN_WIDE = 12;
const COLUMN_NARROW = 26;
const TABLE_TOP = 2.5;

/**
 * quantities one under another in a panel of numbers: the header of each (hidden on a phone when asked) and under it its rows of
 * values; gives back the height the table ends at, for what stands under it
 */
export function quantities(s: Sheet, panel: Box, list: Quantity[], opt: { hideHeads?: boolean; columns?: number } = {}): number {
  const hideHeads = opt.hideHeads ?? false;
  const dy = s.narrow ? LINE_NARROW : LINE_WIDE;
  const left = panel.x0 + (s.narrow ? VALUES_LEFT_NARROW : VALUES_LEFT_WIDE);
  const dx = opt.columns ? (panel.x1 - left - (s.narrow ? 9 : 8)) / (opt.columns - 1) : s.narrow ? COLUMN_NARROW : COLUMN_WIDE;
  let y = panel.y1 - TABLE_TOP;
  for (const q of list) {
    const heads = !(hideHeads && s.narrow);
    s.label(q.head, panel.x0, y, { hide: hideHeads });
    if (heads) y -= dy;
    for (const row of q.rows) {
      valueRow(s, row.cells, left, y, dx, row.tone, row.times);
      y -= dy;
    }
    y -= s.narrow ? BLOCK_GAP_NARROW : BLOCK_GAP_WIDE;
  }
  return y;
}
