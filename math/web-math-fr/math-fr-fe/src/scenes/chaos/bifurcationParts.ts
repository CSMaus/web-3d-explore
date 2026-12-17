import { ALL_COLS, SPLITS, C_HI, C_LO, NONE, R_AXIS, R_HI, R_LO, START, WINDOW_START, YEARS, main, rossDots, zoomed } from "@/scenes/chaos/bifurcationData";
import { word } from "@/scenes/chaos/bifurcationText";
import { diagramOf, runItem } from "@/scenes/chaos/diagram";
import { sLine, sText } from "@/scenes/kit";
import { TEXT_SIZES, titleSpots, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { labelOf, numberOf, segmentOf } from "@/scenes/stage/items";
import { textMark } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import { plain, plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { Book } from "@/scenes/stage/sheet";
import type { Sheet } from "@/scenes/stage/sheet";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/**
 * the parts of the page on the bifurcations that the shared builder has no kind for: the map of dots, the run of the rule year by year, the axes of a map (whose
 * horizontal axis does not start at 0) and the places of the pieces on the wide stage and on a phone. the sizes of text, the colours and the places of titles are
 * the builder's; this file says where the maps and the charts stand, and what an act and a step hold
 */
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** the words of the page: the ids the sheets asked for are kept in the book, for the check of the keys */
export const BOOK = new Book(word);

// --- the drawings ---

export const MAP_DEF = diagramOf(main, ROLE_TONES.one, ROLE_TONES.muted);
export const ZOOM_DEF = diagramOf(zoomed, ROLE_TONES.one, ROLE_TONES.muted);
export const ROSS_DEF = diagramOf(rossDots, ROLE_TONES.sky, ROLE_TONES.muted);
export const RUN_DEF = runItem(ROLE_TONES.one, START, YEARS);
export const CYCLE_DEF = runItem(ROLE_TONES.one, WINDOW_START, YEARS);
export const LINE_DEF = segmentOf(ROLE_TONES.muted, 1);

// the weight of the lines of axes, the gap of the numbers of the vertical axis from it
const AXIS_W = 1;
const NUM_GAP = 1.6;

type AxesProps = "x0" | "y0" | "x1" | "y1" | "lo" | "hi" | "show";

/** the two axes of a map from the corner of its box, and, where `show` is above 0, the numbers `lo` and `hi` at the ends of the vertical one */
function axesParts(p: Record<AxesProps, number>): { lines: Point[][]; texts: { s: string; x: number; y: number }[] } {
  const lines: Point[][] = [[[p.x0, p.y0], [p.x1, p.y0]], [[p.x0, p.y0], [p.x0, p.y1]]];
  if (p.show <= 0) return { lines, texts: [] };
  return { lines, texts: [{ s: plain(p.lo), x: p.x0 - NUM_GAP, y: p.y0 }, { s: plain(p.hi), x: p.x0 - NUM_GAP, y: p.y1 }] };
}

/** the axes of a map: the numbers of the horizontal axis are items of the step, since a step marks its own settings on it */
export const AXES_DEF: CustomItem<AxesProps> = {
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "lo", "hi", "show"],
  draw: (ctx: Ctx, p) => {
    const { lines, texts } = axesParts(p);
    for (const pts of lines) sLine(ctx.pen, ctx.st, pts, ROLE_TONES.muted(), AXIS_W);
    for (const t of texts) sText(ctx.pen, ctx.st, t.s, t.x, t.y, ROLE_TONES.muted(), "right", sizeOf(ctx.st, "number"));
  },
  marks: (ctx: Ctx, p) => {
    const { lines, texts } = axesParts(p);
    return [...lines.map((pts) => ({ pts, r: half(ctx.st, AXIS_W), through: true })), ...texts.map((t) => textMark(ctx, t.s, t.x, t.y, "right"))];
  },
};

// --- where things stand ---

/** the places of the pieces on a stage, in stage units from the bottom left of the field: boxes and points only, the sizes of text come from the builder */
export type Geo = {
  /** the map of the rule, and the chart of years under it */
  map: Box;
  year: Box;
  /** the four small charts of the first step: the left side of the first, the step from one to the next, the width of each, their bottom and top */
  quad: { x0: number; pitch: number; w: number; y0: number; y1: number };
  /** the record of the setting beside the chart of years, and the place of the name of the window of 3 values with the rows it is set in */
  record: Point;
  window: Point;
  windowRows: number;
  /** the bars of the step about the factor: the left end of all, their height, the bottom of the longer one, of the row of copies of the shorter one under it, and of the shorter one */
  bars: { x0: number; h: number; big: number; copies: number; small: number };
  /** the heights of the line of the brackets of the gaps and of their numbers on a phone, where the title of the setting stands in the rows under the map; null on the wide stage, which sets them in the rows */
  bracket: { line: number; number: number } | null;
  /** the calculation of the ratio under the bars */
  calc: Point;
  /** the two maps of the step about the other system, the record of its factor, and the name of the constant under them with the rows it is set in */
  left: Box;
  right: Box;
  factor: Point;
  real: Point;
  realRows: number;
  /** the map that stands over the zoomed piece, and the piece */
  upper: Box;
  piece: Box;
};

// the field of the wide stage is 100 by 45.8 units, the field of the narrow stage 100 by 100; a text of the main size is 3.6 units tall on the first, 8.6 on the second
const WIDE: Geo = {
  map: { x0: 13, y0: 27, x1: 95, y1: 40 },
  year: { x0: 13, y0: 9.5, x1: 50, y1: 17.5 },
  quad: { x0: 13, pitch: 22.5, w: 19, y0: 8, y1: 16 },
  record: [58, 13.5],
  window: [76, 12.5],
  windowRows: 1,
  bars: { x0: 24, h: 2.4, big: 12.6, copies: 8.8, small: 5 },
  bracket: null,
  calc: [72, 8],
  left: { x0: 8, y0: 20, x1: 49, y1: 35 },
  right: { x0: 55, y0: 20, x1: 96, y1: 35 },
  factor: [78, 7],
  real: [30, 6.5],
  realRows: 1,
  upper: { x0: 13, y0: 31, x1: 95, y1: 42 },
  piece: { x0: 13, y0: 9.5, x1: 95, y1: 19.5 },
};

// on a phone the right edge of a map is 92 or 96: its last number is centred on it, and a title is set from it to the left
const NARROW: Geo = {
  map: { x0: 18, y0: 62, x1: 92, y1: 84 },
  year: { x0: 18, y0: 19, x1: 54, y1: 33 },
  quad: { x0: 4, pitch: 23.5, w: 19, y0: 18, y1: 36 },
  record: [80, 26],
  window: [78, 26],
  windowRows: 3,
  bars: { x0: 28, h: 3.4, big: 24, copies: 19, small: 14 },
  bracket: { line: 35, number: 28.5 },
  calc: [52, 7],
  left: { x0: 18, y0: 76, x1: 92, y1: 86 },
  right: { x0: 4, y0: 43, x1: 96, y1: 53 },
  factor: [27, 11.5],
  real: [78, 19],
  realRows: 3,
  upper: { x0: 18, y0: 70, x1: 92, y1: 84 },
  piece: { x0: 18, y0: 26, x1: 92, y1: 40 },
};

export const geoOf = (narrow: boolean): Geo => (narrow ? NARROW : WIDE);

/** the x of a value on an axis over a box, from `lo` at its left side to `hi` at its right */
export const along = (b: Box, lo: number, hi: number, v: number): number => b.x0 + ((v - lo) / (hi - lo)) * (b.x1 - b.x0);
/** the height of a share, 0 to 1, in a box */
export const up = (b: Box, v: number): number => b.y0 + v * (b.y1 - b.y0);
/** the x of a setting r on the map of the rule, and of a setting c on the map of the second system */
export const rx = (b: Box, r: number): number => along(b, R_AXIS, R_HI, r);
export const cx = (b: Box, c: number): number => along(b, C_LO, C_HI, c);
/** the box the dots of the map of the rule fill: from its first column, which stands clear of the axis */
export const dbox = (b: Box): Box => ({ ...b, x0: rx(b, R_LO) });
export const boxProps = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
export const middle = (a: number, b: number): number => (a + b) / 2;
export const centreOf = (b: Box): Point => [middle(b.x0, b.x1), middle(b.y0, b.y1)];

/** the spec of the chart of years: 30 years, shares from 0 to 1 */
export const YEAR: AxesSpec = { xMax: YEARS, yMin: 0, yMax: 1, xTicks: [10, 20, 30], yTicks: [0, 1] };

// --- the rows of numbers under a map ---

// the least gap between the rows of numbers under a map, in stage units, and the pad of the plate of a text; the gap between a line and the text it ends over, in pixels
const ROW_GAP = 1.2;
const LEAST_BELOW = 3;
const BELOW_PX = 15;
const END_GAP_PX = 10;
const LIFT_PX = 3;
const AFTER_PX = 6;

/** the height of a number's text on this stage */
export const numberH = (s: Sheet): number => unitsOf(s.narrow, TEXT_SIZES.number);
/** the height over the top of a map at which its titles stand: where the shared builder sets the title of a vertical axis, and a little higher, so the plate of a title clears the top of the map and of the lines through it */
export const titleUp = (s: Sheet): number => titleSpots(s.narrow).up + unitsOf(s.narrow, LIFT_PX);
/** how far right of a marked line a text that starts at it begins, so the line does not touch the text */
export const besideLine = (s: Sheet): number => unitsOf(s.narrow, AFTER_PX);
/** the step from one row of numbers under a map to the next */
export const rowStep = (s: Sheet): number => numberH(s) + ROW_GAP;
/** the height of row `k` of text under a map: row 0 is where the numbers of the axis stand, as the builder sets them */
export const rowOf = (s: Sheet, b: Box, k: number): number => b.y0 - Math.max(LEAST_BELOW, unitsOf(s.narrow, BELOW_PX)) - k * rowStep(s);
/** the height a line stops at over the row `k`, a little over the top of the text, and the height one stops at under it */
export const overRow = (s: Sheet, b: Box, k: number): number => rowOf(s, b, k) + numberH(s) / 2 + unitsOf(s.narrow, END_GAP_PX);
export const underRow = (s: Sheet, b: Box, k: number): number => rowOf(s, b, k) - numberH(s) / 2 - unitsOf(s.narrow, END_GAP_PX);

// --- the pieces a step names ---

type Align = "left" | "center" | "right";
// the numbers of the axes, by the digits they are written with: a number on the axis has as many digits as the same number in the text of the page
const NUM_CACHE = new Map<string, ReturnType<typeof numberOf>>();
const numDef = (align: Align, digits: number) => {
  const key = `${align}${digits}`;
  const found = NUM_CACHE.get(key);
  if (found) return found;
  const made = numberOf(ROLE_TONES.muted, align, (v: number) => plainTo(v, digits));
  NUM_CACHE.set(key, made);
  return made;
};
const AXIS_DIGITS = 4;
const LABEL = { left: labelOf(ROLE_TONES.muted, "left"), right: labelOf(ROLE_TONES.muted, "right") };
type Hold = { off?: boolean };

// on a phone the title of a horizontal axis stands in the third row under the map, a little higher, so the numbers of the second row, where a number may be set to keep clear of its neighbours, stay clear of it
const TITLE_RAISE_PX = 5;
/** the height of the title of a horizontal axis: under the numbers of the axis, as the builder sets the title of a time axis */
export const axisTitleY = (s: Sheet, b: Box, compact: boolean): number => {
  if (!s.narrow) return b.y0 - titleSpots(false).down;
  // a map whose numbers keep to the first row has its title a row and a half under them; one that may have a number in the second row has it under that row
  return compact ? rowOf(s, b, 0) - unitsOf(true, COMPACT_PX) : rowOf(s, b, 2) - unitsOf(true, TITLE_RAISE_PX);
};
const COMPACT_PX = 26;

/** the title of the horizontal axis of a map: at the right end of its axis, under it */
export function axisTitle(s: Sheet, name: string, id: string, b: Box, o: Hold = {}, compact = false): string {
  return title(s, name, id, b.x1, axisTitleY(s, b, compact), "right", o);
}

/** a title that stands in several steps under one name; its text is the approved text of the label `id` */
export function title(s: Sheet, name: string, id: string, x: number, y: number, align: "left" | "right", o: Hold = {}): string {
  s.book.words.add(id);
  s.words.add(id);
  return s.use(name, LABEL[align], { x, y, text: s.book.word(id) }, o);
}

/** a number that stands in several steps under one name */
export function stay(s: Sheet, name: string, x: number, y: number, value: number, align: Align = "center", o: Hold = {}, digits = AXIS_DIGITS): string {
  return s.use(name, numDef(align, digits), { x, y, value }, o);
}

/** a line that stands in several steps under one name */
export function stayLine(s: Sheet, name: string, a: Point, b: Point, o: Hold = {}): string {
  return s.use(name, LINE_DEF, { x0: a[0], y0: a[1], x1: b[0], y1: b[1], draw: 1 }, o);
}

// the seconds a value takes to glide from what the step before held to what this step holds
const GLIDE = 0.5;

/**
 * a value that the act `act` sets, `of` its value: the act lays it over the pose, and a cue at the start of the step keeps it from fading out and in when the
 * step before holds another, so the item stands still while its value glides
 */
export function drive(s: Sheet, item: string, prop: string, act: string, of: (value: number) => number, start: number): void {
  s.act(act, (value) => ({ [item]: { [prop]: of(value) } }));
  s.cue(item, prop, (values) => of(values[act] ?? start), 0, GLIDE);
}

/** a value that the step holds: it glides to it from the step before */
export function hold(s: Sheet, item: string, prop: string, to: number): void {
  s.cue(item, prop, to, 0, GLIDE);
}

/**
 * a map and what stands with it on every step that shows it, under the names it keeps from step to step: the axes, the title of the vertical axis at the top left,
 * the title of the setting at the top right, and the numbers at the two ends of the setting. `reach` is how many columns of the map are drawn
 */
export function ruleMap(s: Sheet, box: Box, reach: number): string {
  s.need(main);
  s.use("map_axes", AXES_DEF, { ...boxProps(box), lo: 0, hi: 1, show: 1 });
  const map = s.use("map", MAP_DEF, { ...boxProps(dbox(box)), reach, lines: 0 });
  title(s, "map_title_y", "axis.share", box.x0 + 1.5, box.y1 + titleUp(s), "left");
  axisTitle(s, "map_title_x", "axis.r", box);
  stay(s, "map_end_lo", rx(box, R_LO), rowOf(s, box, 0), R_LO);
  stay(s, "map_end_hi", box.x1, rowOf(s, box, 0), R_HI);
  return map;
}

/** the full reach of a map, for steps that show it all, and the reach of one that is not drawn */
export const FULL = ALL_COLS;
export const EMPTY = NONE;

/**
 * a marked setting r on the map of the rule: a line from the top of the map to just over its number, which stands in row 0 under the map, centred at the line or
 * (`align`) ending or starting at it, so two settings close together keep their numbers clear of each other; it stands under one name on every step that has it
 */
export function marker(s: Sheet, name: string, box: Box, r: number, align: Align = "center", o: { digits?: number; row?: number } = {}): { line: string; number: string } {
  const x = rx(box, r);
  const row = o.row ?? 0;
  const line = stayLine(s, `${name}_line`, [x, box.y1], [x, overRow(s, box, row)]);
  const number = stay(s, `${name}_number`, x, rowOf(s, box, row), r, align, {}, o.digits ?? SPLIT_DIGITS);
  return { line, number };
}

// the digits of a setting on the axis: as many as the text of the page writes (3,449 and 3,544; 3,57 and 3,83 with two)
const SPLIT_DIGITS = 3;
export const CLOSE_DIGITS = 2;

/**
 * the three splits of a map as lines with their numbers. the last of them stands close to the one before, so on a phone its number is set in the second row, starting
 * at its line, and the line runs down to it, where in the first row it would touch the number of the split before
 */
export function splitMarks(s: Sheet, box: Box): string[] {
  const [three, four, eight] = SPLITS;
  const marks = [
    marker(s, "mk_three", box, three),
    marker(s, "mk_four", box, four, "right"),
    marker(s, "mk_eight", box, eight, "left", { row: s.narrow ? 1 : 0 }),
  ];
  return marks.map((m) => m.line);
}

/**
 * the chart of years of the rule at a setting: its axes, the run of the rule year by year, and the record of the setting beside it, which follows the run.
 * the setting is the value of the act `act` when there is one
 */
export function yearChart(s: Sheet, g: Geo, r: number, act: string | null, years = YEARS): { axes: string; run: string } {
  // the vertical axis of the chart is the share the map is named by over it, so it keeps no title of its own: the titles of the map and of the chart would stand too near each other
  const axes = s.graph(g.year, YEAR, { time: "axis.year" });
  s.need(main);
  const run = s.use("run", RUN_DEF, { ...boxProps(g.year), r, n: years });
  if (act) drive(s, run, "r", act, (v) => v, r);
  else hold(s, run, "r", r);
  return { axes, run };
}
