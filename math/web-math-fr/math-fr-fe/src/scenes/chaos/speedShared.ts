import { PLAIN } from "@/scenes/chaos/speedColours";
import type { Tone } from "@/scenes/chaos/speedColours";
import { ACCEL_GRAPH, PATH_GRAPH, SECTION_SIZES, SPEED_GRAPH, ZOOM_GRAPH, section, sectionEnds, sectionPoint } from "@/scenes/chaos/speedGraphs";
import { CAR_SIZE, DIAL_SIZE, ODO_SIZE, ROAD_SIZE, SIGN_SIZE, car, odo, road, sign, speedo } from "@/scenes/chaos/speedPieces";
import type { Place, Size } from "@/scenes/chaos/speedShapes";
import { GAP_SIZE, LINE_SIZE, TAB_AFTER, TAB_BEFORE, TAB_SIZE, TRIO_SIZE, numLine, tab, trio } from "@/scenes/chaos/speedTables";
import { frameArea, graphEdge as edgeOf, tablePose as poseOf } from "@/scenes/stage/frames";
import type { Edge, Frame, Need } from "@/scenes/stage/frames";
import { live } from "@/scenes/stage/items";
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

// --- where an item stands in a frame of the field: the frames, the field and the units are the shared ones of the stage (`src/scenes/stage/frames.ts`) ---

export { FIELD, frameArea, tieStop, unitPx, unitsOf } from "@/scenes/stage/frames";
export type { Edge, Frame, Need } from "@/scenes/stage/frames";

/** the sizes of text in pixels this page was built on, before pack 7, on each stage: the page keeps them (`oldType` of its scene) until it is rebuilt on the shared builder */
export const TEXT_PX = { wide: { main: 20, number: 13, label: 13, calc: 14 }, narrow: { main: 18, number: 13, label: 13, calc: 14 } };

const NO_EDGE: Edge = { l: 0, r: 0, t: 0, b: 0 };

/** the centre and the scale that fit an item of this size to a frame, the room `edge` takes (in pixels) kept clear, which is the room the size itself gives, if it gives one, when `edge` is left out: the pose values `x`, `y`, `k` */
export function placeIn(narrow: boolean, frame: Frame, size: Size, edge?: Edge): Place {
  const a = frameArea(narrow, frame, edge ?? size.room?.(narrow ? TEXT_PX.narrow : TEXT_PX.wide) ?? NO_EDGE);
  return { x: a.x, y: a.y, k: Math.min(a.w / size.w, a.h / size.h) };
}

/** the room the numbers and the axis names of a graph take around its plot, in pixels of a stage, at the sizes of text of this page */
export const graphEdge = (narrow: boolean, right = 0.6, need: Need = {}): Edge => edgeOf(narrow, right, need, narrow ? TEXT_PX.narrow : TEXT_PX.wide);

/** the plot area of a graph that fills a frame, with the room of its text kept clear: the pose values `x`, `y`, `w`, `h` of `pathGraph`, `zoom`, `speedGraph`, `accelGraph` and `section` */
export const plotIn = (narrow: boolean, frame: Frame, edge: Edge = graphEdge(narrow)): { x: number; y: number; w: number; h: number } => frameArea(narrow, frame, edge);

/** the pose values of a table that fills a frame, at the sizes of text of this page (see `tablePose` of the stage) */
export const tablePose = (narrow: boolean, frame: Frame, cols = 3, rows = 4, widest?: number): { x: number; y: number; k: number; pitch: number; rowGap: number } =>
  poseOf(narrow, frame, cols, rows, widest, narrow ? TEXT_PX.narrow : TEXT_PX.wide);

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
