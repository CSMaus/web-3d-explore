import { INK, ONE, SKY, TWO } from "@/lib/draw";
import { TABLES, axesOf, curveOf, mapIn, tableOf } from "@/scenes/chaos/speedItems";
import type { AxesSpec, Range } from "@/scenes/chaos/speedItems";
import type { Box, Lay, Sheet, Tone } from "@/scenes/chaos/speedSheet";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Items, Read } from "@/scenes/stage/types";
import { BALL_AFTER, BRAKE_STOP, SPEEDUP_GAIN, brakeSpeed, brakeWay, hillHeight } from "@/systems/derivative";

/** what the steps share: the ranges of the graphs, their axes and curves, and the placing of titles, calc lines and dials */

// the largest numbers a graph holds
export const WAY_TOP = 45;
export const SPEED_TOP = 22;
export const FAST_TOP = 100;
export const HILL_TOP = 22;
export const HILL_SPAN = 200;
export const ROAD_SPAN = 120;
export const ROAD_TOP = 12;
export const BALL_TOP = 7;
export const BALL_HIT = 2;
export const BACK_TOP = 90;
export const ACC_LOW = -6;
export const ACC_HIGH = 4;

export const WAY_A: AxesSpec = { xMax: 3.5, yMin: 0, yMax: FAST_TOP, xTicks: [1, 2, 3], yTicks: [20, 40, 60, 80, 100] };
export const WAY_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: WAY_TOP, xTicks: [1, 2, 3, 4], yTicks: [10, 20, 30, 40] };
export const SPD_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: SPEED_TOP, xTicks: [1, 2, 3, 4], yTicks: [5, 10, 15, 20] };
export const ACC_B: AxesSpec = { xMax: BRAKE_STOP, yMin: ACC_LOW, yMax: ACC_HIGH, xTicks: [], yTicks: [-5, 3], xNumbers: false };
export const BACK_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: BACK_TOP, xTicks: [1, 2, 3, 4], yTicks: [40, 80] };
export const HILL_B: AxesSpec = { xMax: HILL_SPAN, yMin: 0, yMax: HILL_TOP, xTicks: [100, 200], yTicks: [5, 20] };
export const ROAD_B: AxesSpec = { xMax: ROAD_SPAN, yMin: 0, yMax: ROAD_TOP, xTicks: [100], yTicks: [10] };
export const BALL_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: BALL_TOP, xTicks: [BALL_HIT], yTicks: [] };
export const MINI_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: WAY_TOP, xTicks: [], yTicks: [], xNumbers: false };

export const AXES = {
  wayA: axesOf(WAY_A),
  wayB: axesOf(WAY_B),
  spdB: axesOf(SPD_B),
  accB: axesOf(ACC_B),
  backB: axesOf(BACK_B),
  hillB: axesOf(HILL_B),
  roadB: axesOf(ROAD_B),
  ballB: axesOf(BALL_B),
  mini: axesOf(MINI_B),
};

/** the way of the speeding-up car: the gain of speed each second, a half of it times the time twice */
export const speedupWay = (t: number): number => (SPEEDUP_GAIN / 2) * t * t;
/** the height of the ball: it comes down to the floor at the hit and goes up again, at the speed of the hit */
export const ballHeight = (t: number): number => BALL_AFTER * Math.abs(t - BALL_HIT);

export const CURVES = {
  way: curveOf(WAY_B, [brakeWay], () => ONE, 2),
  spd: curveOf(SPD_B, [brakeSpeed], () => TWO, 2),
  hill: curveOf(HILL_B, [hillHeight], () => ONE, 2),
  ball: curveOf(BALL_B, [ballHeight], () => ONE, 2),
  backWay: curveOf(BACK_B, [brakeWay], () => ONE, 2),
  threeWay: curveOf(WAY_B, [brakeWay, speedupWay], () => ONE, 2),
  threeSpd: curveOf(SPD_B, [brakeSpeed, (t: number) => SPEEDUP_GAIN * t], () => TWO, 2),
  threeAcc: curveOf(ACC_B, [() => -5, () => SPEEDUP_GAIN], () => SKY, 2),
  miniWay: curveOf(MINI_B, [brakeWay], () => ONE, 1),
};
export const mapper = (box: Box, spec: Range) => (t: number, v: number): [number, number] => mapIn(box, spec, t, v);

/** the box of a graph as the props of its item */
export const propsOf = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });

// where the titles of a graph stand, from its box, on the wide stage and on a phone
const TITLE_UP_WIDE = 4;
const TITLE_UP_NARROW = 4.5;
const TIME_DOWN_WIDE = 8;
const TIME_DOWN_NARROW = 12.5;

/** the titles of the axes: the quantity at the top of the vertical axis, the time under the numbers at the right end of the horizontal one */
export function titles(s: Sheet, b: Box, vertical: string, time?: string, own: { up?: number; down?: number; hide?: boolean } = {}): void {
  s.label(vertical, b.x0 + 1.5, b.y1 + (own.up ?? (s.narrow ? TITLE_UP_NARROW : TITLE_UP_WIDE)), { hide: own.hide });
  if (time) s.label(time, b.x1, b.y0 - (own.down ?? (s.narrow ? TIME_DOWN_NARROW : TIME_DOWN_WIDE)), { align: "right" });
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

/** the box of the graph that takes the whole width, for steps that have nothing beside it */
export function wideChart(lay: Lay): Box {
  return lay.narrow ? { x0: 18, y0: 30, x1: 94, y1: 86 } : { x0: 13, y0: 14, x1: 118, y1: 60 };
}

const COLOURS: Record<Tone, () => string> = { ink: () => INK, muted: () => INK, one: () => ONE, two: () => TWO, sky: () => SKY };

/** a line of values that come in by columns at the given times, or stand at once without times */
const SHOW_OVER = 0.05;

/** the tables of the page by the tone of their cells: one item for each, whose cells the pose names */
export const TABLE: Record<Tone, ReturnType<typeof tableOf>> = { ink: tableOf(COLOURS.ink), muted: tableOf(COLOURS.muted), one: tableOf(COLOURS.one), two: tableOf(COLOURS.two), sky: tableOf(COLOURS.sky) };

/** the place in the list of tables of the cells of one table of a step, which the step prepares ahead of the reader */
export function tableData(s: Sheet, cells: () => string[][]): number {
  const data = lazyOf(cells);
  TABLES.push(data);
  s.need(data);
  return TABLES.length - 1;
}

export function valueRow(s: Sheet, cells: () => string[], x0: number, y: number, dx: number, tone: Tone, times?: number[]): string {
  const name = s.own(`table_${tone}`, TABLE[tone], { x0, y0: y, dx, dy: 0, show: times ? 0 : COLUMNS_ALL, data: tableData(s, () => [cells()]) });
  times?.forEach((at, k) => s.cue(name, "show", k + 1, at, SHOW_OVER));
  return name;
}
// a row that stands at once shows every column it has
const COLUMNS_ALL = 99;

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
 * quantities one under another in a panel: the header of each (hidden on a phone when asked) and under it its rows of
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
