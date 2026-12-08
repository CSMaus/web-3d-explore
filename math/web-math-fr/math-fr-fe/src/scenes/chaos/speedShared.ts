import { PLAIN } from "@/scenes/chaos/speedColours";
import type { Tone } from "@/scenes/chaos/speedColours";
import { ACCEL_GRAPH, PATH_GRAPH, SECTION_SIZES, SPEED_GRAPH, ZOOM_GRAPH, section, sectionEnds, sectionPoint } from "@/scenes/chaos/speedGraphs";
import { CAR_SIZE, DIAL_SIZE, ODO_SIZE, ROAD_SIZE, SIGN_SIZE, car, odo, road, sign, speedo } from "@/scenes/chaos/speedPieces";
import type { Place, Size } from "@/scenes/chaos/speedShapes";
import { GAP_SIZE, LINE_SIZE, TAB_AFTER, TAB_BEFORE, TAB_SIZE, TRIO_SIZE, numLine, tab, trio } from "@/scenes/chaos/speedTables";
import { NARROW_STAGE } from "@/scenes/kit";
import { CAMERA_WIDE, COLUMNS_FROM, fieldSizes } from "@/scenes/stage/field";
import { live } from "@/scenes/stage/items";
import type { Point } from "@/scenes/stage/geometry";
import type { FormulaItem, Items, TieItem } from "@/scenes/stage/types";

/**
 * the shared items of the page on the derivative, declared once, with the colours of the chapter and the makers the four
 * groups of steps use for the items of their own. a group names these items in its poses and never declares them again. every item is posed by `x` and `y` (the centre of its box
 * or plot area on the stage) and `k` (its scale), and by its own properties, each described where the item is made. every
 * property has a declared default, so a pose gives only what differs from it
 */
export { ACCEL, AFTER, ALERT, BEFORE, PATH, PLAIN, PLATE, QUIET, SPEED, TIME, inColour, liveTex, liveWith, texOf } from "@/scenes/chaos/speedColours";
export type { Part, Tone } from "@/scenes/chaos/speedColours";
export { carOf, dialAt, dialEnd, dialReading, dialUnit, odoUnit, roadAt, trackEnd, DIAL_MOST, DIAL_STEP, ROAD_MARK } from "@/scenes/chaos/speedPieces";
export { arrived, spot } from "@/scenes/chaos/speedShapes";
export type { Place, Size, Values } from "@/scenes/chaos/speedShapes";
export { gapTable, hillRows, lineCell, shown, tabCell, timeRows } from "@/scenes/chaos/speedTables";
export { speedupWay } from "@/scenes/chaos/speedGraphs";

// --- where an item stands in a frame of the field ---

/** a frame of the field in percent: `[x0, x1, y0, y1]`, x from the left and y from the top, as docs/story-pack-6/layout.md writes it */
export type Frame = readonly [x0: number, x1: number, y0: number, y1: number];

/** the room around a plot that text takes, in pixels of the canvas: left, right, top, bottom */
export type Edge = { l: number; r: number; t: number; b: number };

const CANVASES = fieldSizes();
const wideCanvas = CANVASES.filter((c) => c.win >= COLUMNS_FROM)[0];
const narrowCanvas = CANVASES.filter((c) => c.win < COLUMNS_FROM)[0];

/**
 * the field of a step on each stage: the wide stage is the field itself, 100 by 57, the size of the picture of every other page, and the
 * narrow stage is the 1 to 1 field, 100 by 100 (`offset` is the left edge of the field on its stage, 0 on both). `unit` is the pixels one
 * stage unit comes to on the canvas the checks use, as `fieldSizes` of the stage engine gives it
 */
export const FIELD = {
  wide: { offset: 0, w: CAMERA_WIDE.w, h: CAMERA_WIDE.h, unit: wideCanvas.w / CAMERA_WIDE.w },
  narrow: { offset: 0, w: NARROW_STAGE.w, h: NARROW_STAGE.h, unit: narrowCanvas.w / NARROW_STAGE.w },
};

/** the least sizes of text in pixels the language of pictures gives, on each stage */
export const TEXT_PX = { wide: { main: 20, number: 13, label: 13, calc: 14 }, narrow: { main: 18, number: 13, label: 13, calc: 14 } };

const PERCENT = 100;
const LEAST_AREA = 1;
const NO_EDGE: Edge = { l: 0, r: 0, t: 0, b: 0 };
const fieldOf = (narrow: boolean) => (narrow ? FIELD.narrow : FIELD.wide);

/** the pixels one stage unit is worth on a stage, and the stage units that this many pixels come to */
export const unitPx = (narrow: boolean): number => fieldOf(narrow).unit;
export const unitsOf = (narrow: boolean, px: number): number => px / fieldOf(narrow).unit;

/**
 * the centre and the size, in stage units, of a frame of the field with the room of its text taken off its sides: `edge` is in
 * pixels, because text does not grow with the scale of an item, so what is fitted is what is left; the centre is that of what is left
 */
export function frameArea(narrow: boolean, frame: Frame, edge: Edge = NO_EDGE): { x: number; y: number; w: number; h: number } {
  const f = fieldOf(narrow);
  const [l, r, t, b] = [edge.l, edge.r, edge.t, edge.b].map((px) => px / f.unit);
  const [cx, cy] = [f.offset + (f.w * (frame[0] + frame[1])) / (2 * PERCENT), f.h * (1 - (frame[2] + frame[3]) / (2 * PERCENT))];
  // a frame the room of its text leaves nothing of keeps a plot of a unit, so what is placed in it is never turned over or lost
  return { x: cx + (l - r) / 2, y: cy + (b - t) / 2, w: Math.max(LEAST_AREA, (f.w * (frame[1] - frame[0])) / PERCENT - l - r), h: Math.max(LEAST_AREA, (f.h * (frame[3] - frame[2])) / PERCENT - t - b) };
}

/** the centre and the scale that fit an item of this size to a frame, the room `edge` takes (in pixels) kept clear, which is the room the size itself gives, if it gives one, when `edge` is left out: the pose values `x`, `y`, `k` */
export function placeIn(narrow: boolean, frame: Frame, size: Size, edge?: Edge): Place {
  const a = frameArea(narrow, frame, edge ?? size.room?.(narrow ? TEXT_PX.narrow : TEXT_PX.wide) ?? NO_EDGE);
  return { x: a.x, y: a.y, k: Math.min(a.w / size.w, a.h / size.h) };
}

// what the numbers and axis names of a graph take around its plot, as the graph draws them (see `speedGraphs.ts`): the side numbers stand
// SIDE_PX or SIDE_LEAST stage units left of the axis and are about a number and a tenth wide; the numbers of the time axis stand NUMBER_PX
// (or NUMBER_LEAST units) under it, a number high; the name of the vertical axis stands over the axis a gap above its top, a label high, and the
// name of the time axis a gap under those numbers, a label high
const SIDE_PX = 10;
const SIDE_LEAST = 1.6;
const NUMBER_PX = 22;
const NUMBER_LEAST = 3;
const NAME_GAP_PX = 4;
const SIDE_WIDTHS = 1.1;
const ROW_TEXTS = 2.4;
const ROW_LEAST_TEXTS = 1.5;
const CHAR_SHARE = 0.6;
const WIDEST_FLAT = 7;
const WIDEST_STEADY = 4;
const STEADY_COLS = 4;
const TIE_GAP_PX = 4;

/** which text a graph keeps room for: the names of its axes (the item draws them with `nameV` and `nameT`) and the numbers of its time axis; both are on by default */
export type Need = { names?: boolean; times?: boolean };

/**
 * the room the numbers and the axis names of a graph take around its plot, in pixels of a stage; `right` is the room at the right in number
 * heights. `need` takes the room of the names, or of the time numbers, away for a graph that does not show them, so a frame is not spent on text that is not there
 */
export const graphEdge = (narrow: boolean, right = 0.6, need: Need = {}): Edge => {
  const [names, times] = [need.names ?? true, need.times ?? true];
  const t = narrow ? TEXT_PX.narrow : TEXT_PX.wide;
  const unit = unitPx(narrow);
  const numbers = Math.max(NUMBER_PX, NUMBER_LEAST * unit) + t.number / 2;
  const [over, under] = [names ? NAME_GAP_PX + t.label : t.number / 2, times || names ? numbers : NUMBER_PX / 2];
  return { l: Math.max(SIDE_PX, SIDE_LEAST * unit) + SIDE_WIDTHS * t.number, r: right * t.number, t: over, b: under + (names ? NAME_GAP_PX + t.label : 0) };
};

/** the plot area of a graph that fills a frame, with the room of its text kept clear: the pose values `x`, `y`, `w`, `h` of `pathGraph`, `zoom`, `speedGraph`, `accelGraph` and `section` */
export const plotIn = (narrow: boolean, frame: Frame, edge: Edge = graphEdge(narrow)): { x: number; y: number; w: number; h: number } => frameArea(narrow, frame, edge);

/**
 * the pose values of a table that fills a frame: the columns stand as far apart as the frame divides them, so the texts do not
 * meet on the narrow stage, and the rows no farther apart than a row of text asks. `cols` is 3 for a table of gaps, 2 for its form of
 * two columns (with `slim` at 1 in the pose) and 4 for the table of the steady car, the column of the heads counted; `rows` counts the
 * row of the heads (4 for a table of gaps, 2 for the table of the steady car)
 */
export function tablePose(narrow: boolean, frame: Frame, cols = 3, rows = 4, widest = cols >= STEADY_COLS ? WIDEST_STEADY : WIDEST_FLAT): { x: number; y: number; k: number; pitch: number; rowGap: number } {
  const a = frameArea(narrow, frame);
  const text = unitsOf(narrow, (narrow ? TEXT_PX.narrow : TEXT_PX.wide).number);
  // rows never nearer than 1.5 text heights and columns never nearer than the widest cell (`widest` characters) and a text height: a frame too small
  // for that is outgrown, never overlapped
  return { x: a.x, y: a.y, k: 1, pitch: Math.max(a.w / cols, widest * CHAR_SHARE * text + text), rowGap: Math.max(ROW_LEAST_TEXTS * text, Math.min(a.h / rows, ROW_TEXTS * text)) };
}

/** the point where a tie from `from` stops at a text or shape of this half size in pixels (`half`) centred on `at`: on the border of its box, a small gap short of it, never inside; the offsets of a tie's pose are this point less the anchor of the item */
export function tieStop(narrow: boolean, at: Point, from: Point, half: { w: number; h: number }, gap = TIE_GAP_PX): Point {
  const [dx, dy] = [from[0] - at[0], from[1] - at[1]];
  const length = Math.hypot(dx, dy);
  if (length === 0) return at;
  const [hw, hh] = [unitsOf(narrow, half.w + gap), unitsOf(narrow, half.h + gap)];
  const reach = Math.min(Math.abs(dx) > 0 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 0 ? hh / Math.abs(dy) : Infinity);
  return [at[0] + dx * reach, at[1] + dy * reach];
}

/** where a value stands on a graph, given the values of its pose, and the ends of its axes, for ties, labels and links */
export const pathPoint = PATH_GRAPH.point;
export const pathEnds = PATH_GRAPH.ends;
export const zoomPoint = ZOOM_GRAPH.point;
export const zoomEnds = ZOOM_GRAPH.ends;
export const speedPoint = SPEED_GRAPH.point;
export const speedEnds = SPEED_GRAPH.ends;
export const accelPoint = ACCEL_GRAPH.point;
export const accelEnds = ACCEL_GRAPH.ends;
export { sectionEnds, sectionPoint };

/** the cell of a table of gaps, given the values of its pose, the row (0 the heads) and the column (0 to 2) */
export const afterCell = TAB_AFTER.cell;
export const beforeCell = TAB_BEFORE.cell;

/** the size of the box of each shared item at scale 1, as a part of a layout takes it */
export const SIZES = {
  road: ROAD_SIZE,
  car: CAR_SIZE,
  odo: ODO_SIZE,
  speedo: DIAL_SIZE,
  tab: TAB_SIZE,
  pathGraph: PATH_GRAPH.size,
  zoom: ZOOM_GRAPH.size,
  tabAfter: GAP_SIZE,
  tabBefore: GAP_SIZE,
  numLine: LINE_SIZE,
  speedGraph: SPEED_GRAPH.size,
  accelGraph: ACCEL_GRAPH.size,
  trio: TRIO_SIZE,
  sign: SIGN_SIZE,
  /** the section graph at scale 1 by kind: 0 the even slope, 1 the hill, 2 the ball */
  section: SECTION_SIZES,
};

/** a formula item whose colour is read when it is drawn; its tex is the `text` of its pose, its box `w` and `h` */
export const formulaOf = (tone: Tone): FormulaItem => live<FormulaItem>({ kind: "formula" }, tone);

/** a tie from the anchor of one item to the anchor of another, moved by the offsets of its pose; it is drawn in order of the `draw` of its pose. the engine's tie takes its ends only from those offsets, so an end that must stop at the border of a text or shape is given by `tieStop` */
export const tieOf = (from: string, to: string, tone: Tone, weight = 1): TieItem => live<TieItem>({ kind: "tie", from, to, weight }, tone);

/** the tex of the record of a limit, and of a derivative, with the number they come to */
export const limTex = (value: string): string => `\\displaystyle\\lim\\limits_{\\Delta t \\to 0} \\frac{\\Delta s}{\\Delta t} = ${value}`;
export const derTex = (value: string): string => `\\frac{ds}{dt} = ${value}`;

export const SHARED: Items = {
  road,
  car,
  odo,
  speedo,
  tab,
  pathGraph: PATH_GRAPH.item,
  zoom: ZOOM_GRAPH.item,
  tabAfter: TAB_AFTER.item,
  tabBefore: TAB_BEFORE.item,
  numLine,
  limF: formulaOf(PLAIN),
  derF: formulaOf(PLAIN),
  speedGraph: SPEED_GRAPH.item,
  accelGraph: ACCEL_GRAPH.item,
  trio,
  sign,
  section,
};
