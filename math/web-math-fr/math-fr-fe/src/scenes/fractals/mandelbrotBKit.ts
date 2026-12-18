import { dotsOf, diagramOf } from "@/scenes/chaos/diagram";
import { sBox, sDot, sLine, sRing, withAlpha } from "@/scenes/kit";
import { main as POND_DOTS } from "@/scenes/chaos/bifurcationData";
import { C_RANGE } from "@/scenes/fractals/mandelbrotActs";
import { C_AXES, C_AXES_SMALL, boxOf, planeIn } from "@/scenes/fractals/mandelbrotKit";
import type { Where } from "@/scenes/fractals/mandelbrotKit";
import { windowItem } from "@/scenes/fractals/mandelbrotWindow";
import type { Level } from "@/scenes/fractals/mandelbrotWindow";
import { GRAB_PX, grabRadius } from "@/scenes/stage/drag";
import { frameBox, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { segmentOf, numberOf } from "@/scenes/stage/items";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { propsOf } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Plane } from "@/scenes/stage/planeAxes";
import { plainTo } from "@/scenes/stage/plain";
import { lazyOf } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { ESCAPE_MOST } from "@/systems/escape";
import { DOUBLING_C } from "@/systems/mandelbrotStory";
import { COPY_VIEWS, DEEP_VIEWS, mapColumns, mostFor, valuesAt } from "@/systems/mandelbrotMap";
import type { View } from "@/systems/escape";

/**
 * the parts of the second half of the page on the Mandelbrot set (steps 11 to 21) that the steps share and the shared builder does not know: the plane of values of c with the names of
 * its axes, the stack of the set over the map of the values the orbit of zero comes to (the two stand on one axis of c, the lines through the places where the part of the set changes
 * and the numbers of those places), the map of the pond under or over it, the windows of the two enlargements, the column of one c on the map, the band of the window of 3 and the
 * axes in space. every text on these pictures is made by the sheet, not by an item
 */

export type { Where } from "@/scenes/fractals/mandelbrotKit";
export { boxOf } from "@/scenes/fractals/mandelbrotKit";

/** the box of a place of the field on a stage given by its flag, not by a sheet: what a step asks ahead for both stages */
export const boxIn = (narrow: boolean, where: Where): Box => frameBox(narrow, narrow ? where.narrow : where.wide);

// --- the plane of values of c, with the names of its axes ---

/**
 * the plane of values of c in an area, with the names of its axes: "right" past the right end of the horizontal axis where the field has room for it there, else over its right end when
 * the plane is wide enough, else nowhere; "up" beside the top end of the vertical one, left out where the plane is too small for it. the name of the plane stands over its left top corner
 * where `named` is on. it is the plane of the first half of the chapter, built the same way
 */
export function valuesPlane(s: Sheet, area: Box, o: { named?: boolean; axes?: typeof C_AXES } = {}, word = "values.plane"): Plane {
  const plane = planeIn(s, area, o.axes ?? C_AXES_SMALL);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  if (o.named !== false) s.label(word, plane.box.x0, plane.box.y1 + gap + lab / 2, { tone: "muted", align: "left" });
  const [across, zero] = plane.toStage([0, 0]);
  const unit = (plane.box.x1 - plane.box.x0) / (C_RANGE.xMax - C_RANGE.xMin);
  const wide = widthOf(s, s.book.word("axis.right"), "label");
  const outside = plane.box.x1 + 2 * gap + wide <= (s.narrow ? 98 : 99);
  const hideRight = s.narrow && !outside && unit < wide + gap;
  const hideUp = s.narrow && unit < widthOf(s, s.book.word("axis.up"), "label") + 4 * gap;
  if (outside) s.label("axis.right", plane.box.x1 + 2 * gap, zero, { tone: "muted", align: "left" });
  else s.label("axis.right", plane.box.x1 - wide, zero + lab / 2 + gap, { tone: "muted", align: "left", hide: hideRight });
  s.label("axis.up", across + gap, plane.box.y1 - lab / 2 - 3 * gap, { tone: "muted", align: "left", hide: hideUp });
  return plane;
}

/** a square of this side centred in an area */
export function squareIn(area: Box, side: number): Box {
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  return { x0: cx - side / 2, y0: cy - side / 2, x1: cx + side / 2, y1: cy + side / 2 };
}

/** the side of the largest square an area holds */
export const sideOf = (area: Box): number => Math.min(area.x1 - area.x0, area.y1 - area.y0);

/** two squares of one side, each as large as both areas allow, centred in its own area: copies that stand side by side or one over the other "in one size" */
export function twinSquares(first: Box, second: Box): [Box, Box] {
  const side = Math.min(sideOf(first), sideOf(second));
  return [squareIn(first, side), squareIn(second, side)];
}

// --- the stack: the set over the map, on one axis of c ---

/** the stretch of the axis of c that the set and the map show, a little past the end of the set on both sides, and its length */
export const AXIS_FROM = -2.1;
export const AXIS_TO = 0.35;
export const AXIS_LENGTH = AXIS_TO - AXIS_FROM;
/** the least and the greatest value on the map */
export const Z_RANGE = { lo: -2, hi: 2 };
/** the columns of the map across the axis, and the columns of the bitmap of the set over it */
export const MAP_COLUMNS = 600;
export const STACK_COLS = 360;

/** the set over the axis, as far up as its box is tall; the map under it, over the same stretch of the axis, with a number at -1 under it */
export const SET_WHERE: Where = { wide: [3, 64, 19.7, 41.4], narrow: [4, 96, 21, 41] };
export const MAP_WHERE: Where = { wide: [3, 64, 54.6, 83], narrow: [4, 96, 53, 72] };

const SET_AXES: AxesSpec = { xMin: AXIS_FROM, xMax: AXIS_TO, yMin: 0, yMax: 1, xTicks: [], yTicks: [], crossX: AXIS_FROM, crossY: 0 };
const MAP_AXES: AxesSpec = { xMin: AXIS_FROM, xMax: AXIS_TO, yMin: Z_RANGE.lo, yMax: Z_RANGE.hi, xTicks: [-1], yTicks: [], crossX: AXIS_FROM, crossY: Z_RANGE.lo };

/** the window of the set that a box of this stage shows: the stretch of the axis across, as far up as the box is tall, row 0 at the top */
function setLevel(narrow: boolean): Level {
  const box = boxIn(narrow, SET_WHERE);
  const high = (AXIS_LENGTH * (box.y1 - box.y0)) / (box.x1 - box.x0);
  return { x: (AXIS_FROM + AXIS_TO) / 2, y: high / 2, w: AXIS_LENGTH, rows: Math.max(1, Math.round((STACK_COLS * (box.y1 - box.y0)) / (box.x1 - box.x0))), most: ESCAPE_MOST };
}

const STACK_WINDOW = windowItem([setLevel(false), setLevel(true)], STACK_COLS);
const MAP_DOTS = lazyOf(() => dotsOf(mapColumns(AXIS_FROM, AXIS_TO, MAP_COLUMNS), Z_RANGE.lo, Z_RANGE.hi));
const STACK_MAP = diagramOf(MAP_DOTS, ROLE_TONES.one, ROLE_TONES.muted);

/**
 * the places on the axis where the part of the set changes and the map's line divides: the end of the heart, the end of the circle and the next division, with the row of its number.
 * the third stands near the second, so its number stands at the left of its line and the line of the second runs up between them
 */
export const JUNCTIONS: { c: number; row: 1 | 2; align: "center" | "right" }[] = [
  { c: DOUBLING_C[0], row: 1, align: "center" },
  { c: DOUBLING_C[1], row: 2, align: "center" },
  { c: DOUBLING_C[2], row: 1, align: "right" },
];

export type Stack = {
  set: Box;
  map: Box;
  /** the stage x of a number c on the axis, on this stage */
  at: (c: number) => number;
  /** the stage length of one unit of c */
  perUnit: number;
  setAxes: string;
  mapAxes: string;
  layer: string;
  dots: string;
  lines: string[];
  numbers: string[];
};

/**
 * the stack of the set over the map, the items of which are named the same on every step that shows it, so they stay where they stand from one step to the next: the set as a
 * layer over the axis (the half of the plane over the real axis), the map of the values the orbit of zero comes to for every c on the axis, the axes of both, and a line through both
 * at each place where the part of the set changes, with the number of the place over the set
 */
export function stackOf(s: Sheet): Stack {
  const [set, map] = [boxOf(s, SET_WHERE), boxOf(s, MAP_WHERE)];
  const perUnit = (set.x1 - set.x0) / AXIS_LENGTH;
  const at = (c: number): number => set.x0 + (c - AXIS_FROM) * perUnit;
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const here = setLevel(s.narrow);
  const layer = s.use("stack_set", STACK_WINDOW.item, { ...propsOf(set), vx: here.x, vy: here.y, vw: here.w });
  s.need(lazyOf(() => STACK_WINDOW.warm()));
  const setAxes = s.graph(set, SET_AXES);
  const mapAxes = s.graph(map, MAP_AXES);
  s.need(MAP_DOTS);
  const dots = s.use("stack_map", STACK_MAP, { ...propsOf(map), reach: MAP_COLUMNS - 1, lines: 0 });
  // two rows of numbers over the set, a clear space between the plates of the rows
  const rowY = (row: 1 | 2): number => set.y1 + gap + num / 2 + (row - 1) * (num + 2 * gap);
  const lines: string[] = [];
  const numbers: string[] = [];
  JUNCTIONS.forEach(({ c, row, align }, k) => {
    const x = at(c);
    // a number over its line ends the line a clear space under it; a number beside its line lets the line run up to the top of it
    const top = align === "center" ? rowY(row) - num / 2 - gap : rowY(row) + num / 2;
    lines.push(s.use(`stack_line_${k}`, segmentOf(ROLE_TONES.ink, 1), { x0: x, y0: map.y0, x1: x, y1: top, draw: 1 }));
    numbers.push(s.use(`stack_num_${k}`, numberOf(ROLE_TONES.ink, align, (v) => plainTo(v, 3)), { x: align === "right" ? x - gap : x, y: rowY(row), value: c }));
  });
  return { set, map, at, perUnit, setAxes, mapAxes, layer, dots, lines, numbers };
}

// how far under its axis the numbers of the map stand: the shared axes put them this far down
const BELOW_LEAST = 3;
const BELOW_PX = 15;

/** the distance under the axis of the map at which the numbers of its axis stand */
export const belowOf = (s: Sheet): number => Math.max(BELOW_LEAST, unitsOf(s.narrow, BELOW_PX));

/**
 * the name of the vertical axis of the map, at the right end of the room between the panels, and the name of the axis of c, at the right end of the row of the numbers of the map's
 * axis, where no number stands
 */
export function nameStack(s: Sheet, stack: Stack, o: { orbit?: boolean } = {}): void {
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  if (o.orbit !== false) s.label("zero.orbit", stack.map.x1, stack.map.y1 + gap + lab / 2, { tone: "muted", align: "right" });
  s.label("axis.c", stack.map.x1, stack.map.y0 - belowOf(s), { tone: "muted", align: "right" });
}

// --- the pond: its map and the map of this chapter turned over ---

/** the stretch of c that the turned map shows: from the c that matches the start of the pond's map, falling to the end of the set */
export const TURNED_FROM = -0.5;
export const TURNED_TO = -2;
const TURNED_DOTS = lazyOf(() => dotsOf(mapColumns(TURNED_FROM, TURNED_TO, MAP_COLUMNS), Z_RANGE.hi, Z_RANGE.lo));
export const TURNED_MAP = diagramOf(TURNED_DOTS, ROLE_TONES.one, ROLE_TONES.muted);
export const TURNED_DATA = TURNED_DOTS;
/** the map of the pond, the one of the page on bifurcations: the same numbers, worked out by the same function of the same data */
export const POND_MAP = diagramOf(POND_DOTS, ROLE_TONES.one, ROLE_TONES.muted);
export const POND_DATA = POND_DOTS;

// --- the windows of the enlargements ---

/** the columns of the picture of an enlargement */
export const PANE_COLS = 240;

const levelOf = (view: View): Level => ({ x: view.x, y: view.y, w: view.w, rows: PANE_COLS, most: mostFor(view.w) });

export const COPY_WINDOW = windowItem(COPY_VIEWS.map(levelOf), PANE_COLS);
export const DEEP_WINDOW = windowItem(DEEP_VIEWS.map(levelOf), PANE_COLS);

// --- the point that is led along the axis, with the column of its c on the map ---

type RingProps = "x" | "y";

const ringCorners = (st: { unit: number }, x: number, y: number): Point[] => {
  const reach = GRAB_PX / st.unit;
  return [[x, y], [x - reach, y - reach], [x + reach, y + reach]];
};

/** the ring of the reach of a dragged point; it declares the centre and two corners of its box, so the checks of layout see it and a label may cross it */
export const GRAB_RING: CustomItem<RingProps> = {
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<RingProps, number>) => sRing(pen, st, p.x, p.y, GRAB_PX / st.unit, ROLE_TONES.muted(), 1),
  marks: ({ st }: Ctx, p: Record<RingProps, number>): Mark[] => ringCorners(st, p.x, p.y).map((pts): Mark => ({ pts: [pts], r: half(st, 1) })),
};

/** the dot that is led along a line of the stage by one act, with the ring of its reach: its place across is `place` of the value of the act */
export function slideOn(s: Sheet, y: number, start: number, act: string, place: (value: number) => number): { dot: string; ring: string; radius: number } {
  const ring = s.own("grab", GRAB_RING, { x: place(start), y }, { solo: true });
  const dot = s.dot(place(start), y, { tone: "one", solo: true, trail: 0, size: 5 });
  s.act(act, (v) => ({ [dot]: { x: place(v) }, [ring]: { x: place(v) } }));
  return { dot, ring, radius: grabRadius(s.narrow) };
}

type ColumnProps = "x" | "y0" | "y1" | "m0" | "m1" | "c";
const COLUMN_DOT_PX = 3;
const COLUMN_WEIGHT = 1.5;

/** the stage places of the values the orbit of zero comes to at the number c of the column, on the map between `m0` and `m1` */
const columnDots = (p: Record<ColumnProps, number>): Point[] => valuesAt(p.c).map((v): Point => [p.x, p.m0 + ((v - Z_RANGE.lo) / (Z_RANGE.hi - Z_RANGE.lo)) * (p.m1 - p.m0)]);

/** the column of one c: a line down through the set and the map, and on the map a dot for each value the orbit of zero comes to at that c */
export const COLUMN: CustomItem<ColumnProps> = {
  kind: "custom",
  props: ["x", "y0", "y1", "m0", "m1", "c"],
  draw: ({ pen, st }: Ctx, p: Record<ColumnProps, number>) => {
    sLine(pen, st, [[p.x, p.y0], [p.x, p.y1]], ROLE_TONES.two(), COLUMN_WEIGHT);
    for (const [x, y] of columnDots(p)) sDot(pen, st, x, y, COLUMN_DOT_PX, ROLE_TONES.ink());
  },
  marks: ({ st }: Ctx, p: Record<ColumnProps, number>): Mark[] => [
    { pts: [[p.x, p.y0], [p.x, p.y1]], r: half(st, COLUMN_WEIGHT), through: true },
    ...columnDots(p).map((pts): Mark => ({ pts: [pts], r: COLUMN_DOT_PX / st.unit })),
  ],
};

// --- the band of the window of 3 ---

type BoxProps = "x0" | "y0" | "x1" | "y1";
const BAND_ALPHA = 0.28;

/** a stripe over a stretch of the map, filled faintly in a colour of a role: what it covers shows through; it declares its box */
export const bandOf = (colour: () => string): CustomItem<BoxProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1"],
  draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => withAlpha(pen, BAND_ALPHA, () => sBox(pen, st, p.x0, p.y0, p.x1, p.y1, colour())),
  marks: (_ctx: Ctx, p: Record<BoxProps, number>): Mark[] => [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }],
});

// --- the axes in space of step `next` ---

type SpaceProps = "cx" | "cy" | "size";
const SPACE_WEIGHT = 1.5;
// the directions of the three axes from the corner they leave: across, up, and the one that goes away, drawn slanting down and left, in shares of the size
const SPACE_ARMS: Point[] = [[1, 0], [0, 1], [-0.55, -0.45]];
const HEAD = 0.1;

const armsOf = (p: Record<SpaceProps, number>): Point[][] =>
  SPACE_ARMS.map(([dx, dy]): Point[] => {
    const [x0, y0] = [p.cx - (p.size * 0.15), p.cy - p.size * 0.1];
    const [x1, y1] = [x0 + dx * p.size * 0.5, y0 + dy * p.size * 0.5];
    const [hx, hy] = [dx * p.size * HEAD, dy * p.size * HEAD];
    // the line, then the two strokes of the head, each a short line back from the end
    return [[x0, y0], [x1, y1], [x1 - hx - hy * 0.6, y1 - hy + hx * 0.6], [x1, y1], [x1 - hx + hy * 0.6, y1 - hy - hx * 0.6]];
  });

/** three axes from one corner, one of them going away from the page: empty axes of a space with no numbers and no names */
export const SPACE: CustomItem<SpaceProps> = {
  kind: "custom",
  props: ["cx", "cy", "size"],
  draw: ({ pen, st }: Ctx, p: Record<SpaceProps, number>) => {
    for (const arm of armsOf(p)) sLine(pen, st, arm, ROLE_TONES.ink(), SPACE_WEIGHT);
  },
  marks: ({ st }: Ctx, p: Record<SpaceProps, number>): Mark[] => armsOf(p).map((pts): Mark => ({ pts, r: half(st, SPACE_WEIGHT) })),
};
