import {
  PATH, PLAIN, QUIET, SIZES, SPEED, TEXT_PX, TIME, carOf, dialAt, dialEnd, dialReading, formulaOf, frameArea, graphEdge, liveTex, odoUnit, pathPoint, placeIn, plotIn, roadAt, tabCell, texOf, tieOf, unitPx, unitsOf,
} from "@/scenes/chaos/speedShared";
import type { Frame, Part, Place, Tone } from "@/scenes/chaos/speedShared";
import { word } from "@/scenes/chaos/speedText";
import type { Point } from "@/scenes/stage/geometry";
import { dotOf, labelOf, numberOf } from "@/scenes/stage/items";
import type { Act, Cue, Item, Items, Link, Pose, Step, StepLayout } from "@/scenes/stage/types";
import { FAST_RATE, STEADY_RATE } from "@/systems/derivative";

/**
 * steps 1 to 7 of the page on the derivative (dials, cover, kmh, letters, function, graph, faster): the steps, the items
 * of their own, their acts and their links, in the shape the page file takes. an own item's name starts with `a` and a
 * capital (aTie, aSum), so it cannot meet the name of an item of another group. the shared items are in speedShared.ts.
 * every step is built twice, for the wide field and the narrow one. on the narrow field there are no ties
 */

// the road: the metres it shows, the room its end numbers need beside it (in metres), the metres between two time marks
const ROAD_SPAN = { wide: 80, narrow: 60 };
// the metres the car of the steps cover and letters drives; their roads are as long as the road of the step before them (80 metres on the wide field, 60 on the phone), so the car that comes from that step is never past the end of the road
const COVER_RUN = 60;
const ROAD_PAD = 10;
const MARK_STEP = 20;
const ORIGIN = { x: 0, y: 0, k: 1 };
// the pixels of the numbers under a road's marks, and the least room of them in stage units
const ROAD_NUMBER_PX = 22;
const ROAD_NUMBER_LEAST = 3;
// the width of a glyph of a formula, in heights of its text; operators and an equals sign count as two glyphs, a thin space as one
const CHAR_W = 0.55;
const WIDE_TEX = /\\[a-zA-Z]+/g;
const THIN_TEX = /\\[,;:! ]/g;
const OPERATOR_GLYPHS = 2;
// the distances, in pixels, of a time mark over a car's roof, of a calculation under the numbers of the road, of a label from what it names
const STAMP_GAP_PX = 6;
const CALC_GAP_PX = 6;
const ODO_NAME_GAP_PX = 32;
// the pixels from the last number of a road to the unit sign standing after it
const ROAD_UNIT_PX = 20;
const NAME_GAP_PX = 4;
// the half height of a number in pixels, and the half height of an odometer window (its number a number and a half, and its padding)
const HALF_NUMBER_PX = 7;
const HALF_ODO_PX = 16;
// the share of the label width a label of the graph steps is allowed, in pixels: a name is at most this wide when room is kept for it
const NAME_PX = 125;
const CAR_PAD_PX = 4;
// the scale of the odometer's pose, which only moves its unit: the unit stands 11 of its own units right of the number
const ODO_K = { wide: 0.5, narrow: 1.2 };
// the cars at the ends of the lines of the step faster: their scale on each stage
const CAR_K = { wide: 0.75, narrow: 1 };
// the height of the middle of a car's body over its anchor, in car units
const CAR_MIDDLE = 2.4;

type Vals = Record<string, number | string>;
type Built = { pose: Record<string, Vals>; cues: Cue<Items>[] };
type Raw = { id: string; layout: StepLayout; hero: string[]; wide: Built; narrow: Built };

const TIES: Items = {};

const lenOf = (parts: readonly Part[]): number =>
  parts.reduce((total, [tex]) => total + (tex === "=" ? OPERATOR_GLYPHS : tex.replace(WIDE_TEX, "x".repeat(OPERATOR_GLYPHS)).replace(THIN_TEX, "x").length), 0);

/** a point of the field given in percent from its left and from its top */
const pt = (n: boolean, x: number, y: number): Point => {
  const a = frameArea(n, [x, x, y, y]);
  return [a.x, a.y];
};

/** the poses and cues of one step on one width, with the helpers that place a formula and tie one item to another */
function sheet(n: boolean) {
  const pose: Record<string, Vals> = {};
  const cues: Cue<Items>[] = [];
  const t = n ? TEXT_PX.narrow : TEXT_PX.wide;
  // the height of a number and of a label in stage units
  const g = unitsOf(n, t.number);
  const lab = unitsOf(n, t.label);
  const put = (name: string, vals: Vals): void => {
    pose[name] = vals;
  };
  const cue = (at: number, item: string, prop: string, to: number, over?: number): void => {
    cues.push({ at, item, prop, to, over });
  };
  const at = (name: string): Point => [Number(pose[name].x), Number(pose[name].y)];
  const nums = (name: string): Record<string, number> => pose[name] as Record<string, number>;
  const formula = (name: string, centre: Point, parts: readonly Part[], px: number, extra: Vals = {}): void => {
    const h = unitsOf(n, px);
    pose[name] = liveTex({ x: centre[0], y: centre[1], w: lenOf(parts) * CHAR_W * h, h, scale: px / t.main, ...extra }, () => texOf(parts, ""));
  };
  const tie = (name: string, from: string, fromAt: Point, to: string, toAt: Point, tone: Tone, extra: Vals = {}): void => {
    if (!(name in TIES)) TIES[name] = tieOf(from, to, tone);
    const [a, b] = [at(from), at(to)];
    pose[name] = { dx0: fromAt[0] - a[0], dy0: fromAt[1] - a[1], dx1: toAt[0] - b[0], dy1: toAt[1] - b[1], draw: 1, ...extra };
  };
  const built = (): Built => ({ pose, cues });
  return { n, t, g, lab, pose, put, cue, at, nums, formula, tie, built };
}
type Sheet = ReturnType<typeof sheet>;

/** the stage units between a road and the numbers under its marks */
const roadRoom = (n: boolean): number => Math.max(ROAD_NUMBER_LEAST, unitsOf(n, ROAD_NUMBER_PX));

/** the road of this many metres across the frame's columns (`x0` to `x1`, in percent), its line `row` percent from the top: the scale comes from the width, the road's own `x` being its metre 40 */
function roadAlong(n: boolean, [x0, x1]: [number, number], span: number, row: number): Place {
  const a = frameArea(n, [x0, x1, row, row]);
  const k = a.w / (span + ROAD_PAD);
  return { x: a.x - k * roadAt(ORIGIN, span / 2)[0], y: a.y, k };
}

/** the height over a road's line at which the time marks stand, over the roof of its car */
const stampRise = (s: Sheet, road: Place): number => SIZES.car.h * road.k + unitsOf(s.n, STAMP_GAP_PX + HALF_NUMBER_PX);

const STAMPS = ["aStampA", "aStampB", "aStampC"];

/** the time marks 1, 2, 3 over the marks 20, 40, 60, over the car's roof; each comes in at the time `when(c)` */
function stamps(s: Sheet, road: Place, when: (c: number) => number): void {
  STAMPS.forEach((name, c) => {
    const x = roadAt(road, (c + 1) * MARK_STEP)[0];
    s.put(name, { x, y: road.y + stampRise(s, road), value: c + 1, alpha: 0 });
    s.cue(when(c), name, "alpha", 1);
  });
}

/** the drive of a car over this many metres at the speed of the steady car, and again after a pause: the odometer counts with it */
const PAUSE = 0.5;
const FADE = 0.4;
const RESTART = 0.2;
function drive(s: Sheet, metres: number): void {
  const run = metres / STEADY_RATE;
  const gone = run + PAUSE;
  const back = gone + FADE + PAUSE / 5;
  const again = back + RESTART;
  const start = again + FADE + PAUSE / 5;
  s.cue(0, "car", "at", metres, run);
  s.cue(0, "odo", "value", metres, run);
  s.cue(gone, "car", "alpha", 0, FADE);
  s.cue(back, "car", "at", 0, RESTART);
  s.cue(back, "odo", "value", 0, RESTART);
  s.cue(again, "car", "alpha", 1, FADE);
  s.cue(start, "car", "at", metres, run);
  s.cue(start, "odo", "value", metres, run);
}

// the cues of a step that builds up: when the first thing comes in, and the time between things
const FIRST_AT = 0.4;
const EACH = 0.6;
const LINE_ARRIVES = 0.4;

// the pixels from the top of a dial's arc to the line its name stands on: the numbers outside the arc, a gap, half a label
const DIAL_NAME_PX = 22 + HALF_NUMBER_PX + NAME_GAP_PX + 6.5;

/** a dial in a frame, and the name over it */
function dialNamed(s: Sheet, frame: Frame, name: string, extra: Vals = {}): Place {
  const dial = placeIn(s.n, frame, SIZES.speedo);
  s.put("speedo", { ...dial, v: STEADY_RATE, ...extra });
  s.put(name, { text: word("speedo.name"), x: dial.x, y: dial.y + (SIZES.speedo.h / 2) * dial.k + unitsOf(s.n, DIAL_NAME_PX) });
  return dial;
}

/** an odometer with the pose that holds its unit after the number, standing at this height, and its name over it */
function odoNamed(s: Sheet, x: number, y: number, unit: boolean): Place {
  const odo = { x, y, k: s.n ? ODO_K.narrow : ODO_K.wide };
  s.put("odo", { ...odo });
  const after = odoUnit(odo);
  if (unit) s.put("aUnitOdo", { text: word("unit.m"), x: after[0], y });
  s.put("aOdoName", { text: word("odo.name"), x: (x + after[0]) / 2, y: y + unitsOf(s.n, HALF_ODO_PX + ODO_NAME_GAP_PX + s.t.label / 2) });
  return odo;
}

// --- step 1, dials ---

function dials(n: boolean): Built {
  const s = sheet(n);
  const span = n ? ROAD_SPAN.narrow : ROAD_SPAN.wide;
  const road = roadAlong(n, n ? [4, 96] : [6, 94], span, n ? 74 : 80);
  s.put("road", { ...road, span });
  s.put("car", { ...road, at: 0, track: 1 });
  const dial = dialNamed(s, n ? [50, 98, 9, 54] : [50, 96, 9, 66], "aSpeedoName");
  odoNamed(s, pt(n, n ? 20 : 24, 0)[0], dial.y, true);
  s.put("aUnitRoad", { text: word("unit.m"), x: roadAt(road, span)[0] + unitsOf(n, ROAD_UNIT_PX), y: road.y - roadRoom(n) });
  drive(s, span);
  return s.built();
}

// --- step 2, cover ---

const COVER_SECONDS = COVER_RUN / STEADY_RATE;
/** the metres of the road of the steps cover and letters, on a stage */
const spanOn = (n: boolean): number => (n ? ROAD_SPAN.narrow : ROAD_SPAN.wide);

function cover(n: boolean): Built {
  const s = sheet(n);
  const road = roadAlong(n, [4, 96], spanOn(n), n ? 58 : 72);
  s.put("road", { ...road, span: spanOn(n) });
  s.put("car", { ...road, at: 0, track: 1 });
  const dial = dialNamed(s, n ? [20, 80, 8, 42] : [52, 94, 7, 45], "aSpeedoName");
  if (!n) odoNamed(s, pt(n, 22, 0)[0], dial.y, true);
  s.cue(0, "car", "at", COVER_RUN, COVER_SECONDS);
  if (!n) s.cue(0, "odo", "value", COVER_RUN, COVER_SECONDS);
  stamps(s, road, (c) => (c + 1) * (MARK_STEP / STEADY_RATE) - LINE_ARRIVES);
  const lineY = road.y - roadRoom(n) - unitsOf(n, HALF_NUMBER_PX + CALC_GAP_PX + s.t.calc / 2);
  [1, 2].forEach((moment, i) => {
    const parts: Part[] = [[String(moment * MARK_STEP), PATH], ["\\div"], [String(moment), TIME], ["="], [String(STEADY_RATE), SPEED]];
    const name = moment === 1 ? "aCoverCalcA" : "aCoverCalcB";
    const unit = moment === 1 ? "aUnitMsA" : "aUnitMsB";
    const centre: Point = n ? [pt(n, 50, 0)[0], lineY - i * unitsOf(n, s.t.calc * 2.4)] : [roadAt(road, moment * MARK_STEP)[0], lineY];
    const arrive = (i + 1) * EACH + FIRST_AT;
    s.formula(name, centre, parts, s.t.calc, { alpha: 0 });
    s.cue(arrive, name, "alpha", 1);
    const e = s.pose[name];
    s.put(unit, { text: word("unit.ms"), x: Number(e.x) + Number(e.w) / 2 + s.g * 0.6, y: Number(e.y), alpha: 0 });
    s.cue(arrive, unit, "alpha", 1);
  });
  s.put("aUnitRoad", { text: word("unit.m"), x: roadAt(road, spanOn(n))[0] + unitsOf(n, ROAD_UNIT_PX), y: road.y - roadRoom(n) });
  s.put("aUnitSec", { text: word("unit.s"), x: roadAt(road, 0)[0], y: road.y + stampRise(s, road) });
  return s.built();
}

// --- step 3, kmh ---

const KMH_LINES: Part[][] = [
  [["60"], ["\\times"], ["60"], ["="], ["3600", TIME]],
  [[String(STEADY_RATE), SPEED], ["\\times"], ["3600", TIME], ["="], ["72\\,000", PATH]],
  [["72\\,000", PATH], ["\\div"], ["1000"], ["="], ["72", SPEED]],
];
const KMH_NAMES = ["aKmhA", "aKmhB", "aKmhC"];

function kmh(n: boolean): Built {
  const s = sheet(n);
  const dial = placeIn(n, n ? [4, 96, 3, 55] : [3, 50, 8, 94], SIZES.speedo);
  s.put("speedo", { ...dial, v: STEADY_RATE, second: 1 });
  if (!n) {
    const road = roadAlong(n, [62, 96], ROAD_SPAN.wide, 10);
    s.put("road", { ...road, span: ROAD_SPAN.wide, side: 1 });
    s.put("car", { ...road, at: 0, track: 1, side: 1 });
    s.cue(0, "car", "at", ROAD_SPAN.wide, ROAD_SPAN.wide / STEADY_RATE);
  }
  const rows = n ? [69, 79, 89] : [38, 56, 74];
  const x = pt(n, n ? 50 : 76, 0)[0];
  KMH_LINES.forEach((parts, i) => {
    s.formula(KMH_NAMES[i], [x, pt(n, 0, rows[i])[1]], parts, s.t.calc, { alpha: 0 });
    s.cue(FIRST_AT + i * EACH, KMH_NAMES[i], "alpha", 1);
  });
  s.put("aUnitDial", { text: word("unit.ms"), x: dialEnd(dial)[0], y: dialEnd(dial)[1] });
  s.put("aUnitKmh", { text: word("unit.kmh"), x: dialEnd(dial, true)[0], y: dialEnd(dial, true)[1] });
  return s.built();
}

// --- steps 4 and 5, letters and function: the table under the road ---

const TABLE_COLUMNS = 3;
const TURNED_ROWS = 4;
// the distances in stage units of the letters step: the tie between a road mark and its column, and the rows of the table, wide and narrow
const LETTER_TIE = { wide: 6, narrow: 16 };
const LETTER_ROWS = { wide: 9, narrow: 14 };
// the pixels between a record and the table under it
const RECORD_GAP_PX = 14;

/** the layout of the road and the table of the steady car, the table's columns standing exactly under the marks 20, 40, 60 of the road; the group is centred in the field */
function lettersPlan(n: boolean, withRoad: boolean, records = false) {
  const road = roadAlong(n, n ? [4, 88] : [16, 94], spanOn(n), 50);
  const pitch = MARK_STEP * road.k;
  const half = unitsOf(n, HALF_NUMBER_PX);
  const rowGap = n ? LETTER_ROWS.narrow : LETTER_ROWS.wide;
  const tie = n ? LETTER_TIE.narrow : LETTER_TIE.wide;
  const record = records ? unitsOf(n, RECORD_GAP_PX + (n ? TEXT_PX.narrow.main : TEXT_PX.wide.main)) : 0;
  const up = withRoad ? stampRise(sheet(n), road) + half : record;
  const below = withRoad ? roadRoom(n) + half + tie : 0;
  const topRow = -(below + half);
  const bottom = topRow - rowGap - half;
  const mid = frameArea(n, [0, 100, 50, 50]).y;
  const shift = mid - (up + bottom) / 2;
  const roadAt0: Place = { ...road, y: shift };
  const tab = { x: roadAt(roadAt0, MARK_STEP * 2)[0] - pitch / 2, y: shift + topRow - rowGap / 2, k: 1, pitch, rowGap, turnGap: 0, turn: 0 };
  return { road: roadAt0, tab, tie, record };
}

/** the pose of a table turned into columns, filling a frame: the heads and the moments run down it, `t` and `s` side by side */
function turnedTab(n: boolean, frame: Frame) {
  const a = frameArea(n, frame);
  const text = unitsOf(n, n ? TEXT_PX.narrow.number : TEXT_PX.wide.number);
  const turnGap = Math.max(a.w / 2, (TURNED_GLYPHS * 0.6 + 1) * text);
  return { x: a.x, y: a.y, k: 1, pitch: 0, rowGap: a.h / TURNED_ROWS, turnGap, turn: 1 };
}
// the widest cell of a turned table, in glyphs
const TURNED_GLYPHS = 3;

// the width of a glyph of a label in heights of its text, and the pixels a label keeps from the edge of the field
const LABEL_GLYPH = 0.6;
const EDGE_PX = 4;
const ROW_NAME_GAP_PX = 12;
const STAGGER = 2.8;
const LIT_SHARE = 0.45;
// the pixels a name of the narrow graph keeps from the edge of the field
const NAME_EDGE_PX = 16;

/** the names of the two rows: at the left of the heads of a flat table, over the heads of a turned one or of a narrow flat one; each kept inside the field */
function rowLabels(s: Sheet, tab: Record<string, number>, turned: boolean): void {
  const [t, w] = [tabCell(tab, 0, -1), tabCell(tab, 1, -1)];
  const near = unitsOf(s.n, HALF_NUMBER_PX + NAME_GAP_PX + s.t.label / 2);
  const half = (id: string): number => unitsOf(s.n, (word(id).length * LABEL_GLYPH * s.t.label) / 2);
  const edge = unitsOf(s.n, EDGE_PX);
  const left = frameArea(s.n, [0, 100, 50, 50]).x - frameArea(s.n, [0, 100, 50, 50]).w / 2;
  const right = left + frameArea(s.n, [0, 100, 50, 50]).w;
  const inside = (x: number, id: string): number => Math.max(left + edge + half(id), Math.min(right - edge - half(id), x));
  if (turned) {
    s.put("aRowT", { text: word("row.t"), x: inside(t[0], "row.t"), y: t[1] + near });
    s.put("aRowS", { text: word("row.s"), x: inside(w[0], "row.s"), y: w[1] + near + unitsOf(s.n, s.t.label * STAGGER) });
    return;
  }
  if (s.n) {
    // the frame round a lit column reaches under and over the rows by this much, so the names stand outside it
    const lit = tab.rowGap * LIT_SHARE + near;
    s.put("aRowT", { text: word("row.t"), x: inside(t[0], "row.t"), y: t[1] + lit });
    s.put("aRowS", { text: word("row.s"), x: inside(w[0], "row.s"), y: w[1] - lit });
    return;
  }
  const gap = unitsOf(s.n, ROW_NAME_GAP_PX + HALF_NUMBER_PX);
  s.put("aRowT", { text: word("row.t"), x: t[0] - gap - half("row.t"), y: t[1] });
  s.put("aRowS", { text: word("row.s"), x: w[0] - gap - half("row.s"), y: w[1] });
}

function letters(n: boolean): Built {
  const s = sheet(n);
  const plan = lettersPlan(n, true);
  s.put("road", { ...plan.road, span: spanOn(n) });
  s.put("car", { ...plan.road, at: 0, track: 1 });
  s.put("tab", { ...plan.tab, cols: 0 });
  stamps(s, plan.road, (c) => FIRST_AT + c * EACH);
  const half = unitsOf(n, HALF_NUMBER_PX);
  for (let c = 0; c < TABLE_COLUMNS; c += 1) {
    const when = FIRST_AT + c * EACH;
    s.cue(when, "tab", "cols", c + 1, LINE_ARRIVES);
    s.cue(when, "tab", "lit", c + 1, LINE_ARRIVES);
    s.cue(when, "car", "at", (c + 1) * MARK_STEP, LINE_ARRIVES + FADE);
    if (n) continue;
    const top = tabCell(s.nums("tab"), 0, c);
    const x = roadAt(plan.road, (c + 1) * MARK_STEP)[0];
    s.tie(`aLetterTie${c}`, "tab", [top[0], top[1] + half], "road", [x, plan.road.y - roadRoom(n) - half], PLAIN, { draw: 0 });
    s.cue(when + LINE_ARRIVES, `aLetterTie${c}`, "draw", 1);
  }
  rowLabels(s, s.nums("tab"), false);
  return s.built();
}

// the records of the step function: s(t) over the heads of the rows, then s(1) = 20, s(2) = 40, s(3) = 60 over their columns
const RECORD_NAMES = ["aRecT", "aRecA", "aRecB", "aRecC"];
const recordParts = (c: number): Part[] => (c < 0 ? [["s", PATH], ["("], ["t", TIME], [")"]] : [["s("], [String(c + 1), TIME], [") ="], [String(STEADY_RATE * (c + 1)), PATH]]);

function fn(n: boolean): Built {
  const s = sheet(n);
  const plan = lettersPlan(n, false, true);
  s.put("tab", { ...(n ? turnedTab(n, [58, 96, 20, 98]) : plan.tab), cols: TABLE_COLUMNS });
  const tab = s.nums("tab");
  const left = frameArea(n, [4, 52, 6, 94]);
  [-1, 0, 1, 2].forEach((c, i) => {
    const cell = tabCell(tab, 0, c);
    const name = RECORD_NAMES[i];
    const above = unitsOf(n, RECORD_GAP_PX + s.t.main / 2 + HALF_NUMBER_PX);
    s.formula(name, n ? [left.x, cell[1]] : [cell[0], cell[1] + above], recordParts(c), s.t.main, { alpha: 0 });
    s.cue(FIRST_AT + (c < 0 ? 3 : c) * EACH, name, "alpha", 1);
  });
  rowLabels(s, tab, n);
  return s.built();
}

// --- steps 6 and 7, graph and faster ---

const WINDOW_LINE = { tMin: 0, tMax: 3, vMin: 0, vStep: 20, tStep: 1 };
const WINDOW_FAST = { tMin: 0, tMax: 3, vMin: 0, vMax: 90, vStep: 10, tStep: 1 };
const STEADY_FN = 1;
const FAST_FN = 2;
const MOMENTS = 3;
const GRAPH_MAX = STEADY_RATE * MOMENTS;
const SIDE_GAP = 1.2;
// how many number heights a step number of the step faster stands from the leg it counts
const STEP_LIFT = 1.6;
const STEP_LIFT_NARROW = 1;
// where the calculation of the step graph stands: just right of the leg of the triangle, at this height in metres
const GRAPH_CALC_LOW = 8;
// where the calculations of the step faster stand on the plot: the moment and the way of each
const FAST_CALC = { steady: { t: 2.45, v: 14 }, fast: { t: 1.5, v: 82 } };
const FAST_MARKS = { steady: { from: 1, to: 2 }, fast: { from: 2, to: 3 } };
const MARKS = ["aMarkA", "aMarkB", "aMarkC"];

const GRAPH_CALC: Part[] = [[String(STEADY_RATE), PATH], ["\\div"], ["1", TIME], ["="], [String(STEADY_RATE), SPEED]];

/** the pose values of a path graph that fills a frame, with the window it shows and its two axis names */
const graphPose = (n: boolean, frame: Frame, window: Record<string, number>, edge = graphEdge(n)): Vals => ({ ...plotIn(n, frame, edge), k: 1, ...window, nameV: 1, nameT: 1 });

function graph(n: boolean): Built {
  const s = sheet(n);
  s.put("pathGraph", { ...graphPose(n, n ? [4, 96, 3, 66] : [1.5, 80, 8, 94], { ...WINDOW_LINE, vMax: GRAPH_MAX }), fn: STEADY_FN, curve: 0, from: 1, to: 2 });
  const pg = s.nums("pathGraph");
  const point = (t: number, v: number): Point => pathPoint(pg, t, v);
  const unit = point(2, 0)[0] - point(1, 0)[0];
  if (n) {
    s.put("tab", { x: point(1, 0)[0] + unit / 2, y: pt(n, 0, 85)[1], k: 1, pitch: unit, rowGap: unitsOf(n, s.t.number) * 2.6, turnGap: 0, turn: 0, cols: TABLE_COLUMNS });
  } else {
    s.put("tab", { ...turnedTab(n, [86, 99, 14, 86]), cols: TABLE_COLUMNS });
    MARKS.forEach((name, c) => {
      const cell = tabCell(s.nums("tab"), 0, c);
      s.put(name, { x: cell[0] - unitsOf(n, HALF_NUMBER_PX * 2 + NAME_GAP_PX), y: cell[1], size: 4, trail: 0, alpha: 0 });
      s.cue(FIRST_AT + (c + 1) * (EACH / 2), name, "alpha", 1);
    });
  }
  const axis = point(0, 0)[1];
  for (let c = 1; c <= MOMENTS && !n; c += 1) {
    const here = point(c, STEADY_RATE * c);
    const when = FIRST_AT + c * (EACH / 2);
    s.tie(`aGraphDown${c}`, "pathGraph", here, "pathGraph", [point(c, 0)[0], axis - unitsOf(n, ROAD_NUMBER_PX) / 2], QUIET, { draw: 0 });
    s.tie(`aGraphAcross${c}`, "pathGraph", here, "pathGraph", [point(0, 0)[0] - unitsOf(n, ROAD_NUMBER_PX / 2), point(0, STEADY_RATE * c)[1]], QUIET, { draw: 0 });
    s.cue(when + LINE_ARRIVES, `aGraphDown${c}`, "draw", 1);
    s.cue(when + LINE_ARRIVES, `aGraphAcross${c}`, "draw", 1);
  }
  const lineAt = FIRST_AT + (MOMENTS + 1) * EACH;
  s.cue(FIRST_AT, "pathGraph", "dots", MOMENTS, MOMENTS * EACH);
  s.cue(lineAt, "pathGraph", "curve", 1, EACH);
  s.cue(lineAt + EACH, "pathGraph", "tri", 1, LINE_ARRIVES);
  const step = point(1.5, STEADY_RATE);
  const rise = point(2, 1.5 * STEADY_RATE);
  s.put("aGraphStep", { x: step[0], y: step[1] - s.g, value: 1, alpha: 0 });
  s.put("aGraphRise", { x: rise[0] + s.g * SIDE_GAP, y: rise[1], value: STEADY_RATE, alpha: 0 });
  const h = unitsOf(n, s.t.calc);
  const width = lenOf(GRAPH_CALC) * CHAR_W * h;
  const low = point(0, n ? GRAPH_CALC_LOW * 2 : GRAPH_CALC_LOW)[1];
  const calcAt: Point = [point(2, 0)[0] + unitsOf(n, HALF_NUMBER_PX) + width / 2, low];
  s.formula("aGraphCalc", calcAt, GRAPH_CALC, s.t.calc, { alpha: 0 });
  const nameHalf = unitsOf(n, (word("steep").length * LABEL_GLYPH * s.t.label) / 2 + NAME_EDGE_PX);
  const nameAt: Point = n ? [Math.min(calcAt[0] - width / 2, pt(n, 100, 0)[0] - 2 * nameHalf), low - h - unitsOf(n, NAME_GAP_PX + s.t.label / 2)] : [calcAt[0] + width / 2 + unitsOf(n, ROW_NAME_GAP_PX), low];
  s.put("aSteep", { text: word("steep"), x: nameAt[0], y: nameAt[1], alpha: 0 });
  for (const name of ["aGraphStep", "aGraphRise", "aGraphCalc", "aSteep"]) s.cue(lineAt + 2 * EACH, name, "alpha", 1);
  return s.built();
}

const calcOf = (rate: number, tone: Tone): Part[] => [[`${rate}\\div 1 = ${rate}`, tone]];

function faster(n: boolean): Built {
  const s = sheet(n);
  const kc = n ? CAR_K.narrow : CAR_K.wide;
  const carPx = SIZES.car.w * kc * unitPx(n) + CAR_PAD_PX;
  const edge = graphEdge(n, (carPx + (n ? 0 : NAME_PX)) / s.t.number);
  s.put("pathGraph", {
    ...graphPose(n, n ? [4, 96, 3, 70] : [3, 97, 10, 94], WINDOW_FAST, edge),
    fn: STEADY_FN, curve: 0, from: FAST_MARKS.steady.from, to: FAST_MARKS.steady.to, fn2: FAST_FN, curve2: 0, from2: FAST_MARKS.fast.from, to2: FAST_MARKS.fast.to,
  });
  const pg = s.nums("pathGraph");
  const point = (t: number, v: number): Point => pathPoint(pg, t, v);
  s.cue(FIRST_AT, "pathGraph", "curve", 1, EACH);
  s.cue(FIRST_AT, "pathGraph", "dots", MOMENTS, MOMENTS * EACH);
  s.cue(FIRST_AT + EACH, "pathGraph", "curve2", 1, EACH);
  s.cue(FIRST_AT + EACH, "pathGraph", "dots2", MOMENTS, MOMENTS * EACH);
  s.cue(FIRST_AT + 3 * EACH, "pathGraph", "tri", 1, LINE_ARRIVES);
  s.cue(FIRST_AT + 3 * EACH, "pathGraph", "tri2", 1, LINE_ARRIVES);
  const end = { steady: point(MOMENTS, STEADY_RATE * MOMENTS), fast: point(MOMENTS, FAST_RATE * MOMENTS) };
  const beside = (SIZES.car.w / 2) * kc + unitsOf(n, CAR_PAD_PX);
  const named = (car: string, name: string, text: string, at: Point): void => {
    const y = at[1] - CAR_MIDDLE * kc;
    s.put(car, { x: at[0] + beside, y, k: kc, bare: 1 });
    if (!n) s.put(name, { text: word(text), x: at[0] + beside + (SIZES.car.w / 2) * kc + unitsOf(n, ROW_NAME_GAP_PX), y: at[1] });
  };
  named("aCarPath", "aCarSteady", "car.steady", end.steady);
  named("car", "aCarFast", "car.fast", end.fast);
  // the number of a step stands under the leg of the steady line and over the leg of the fast one
  const marks: [string, string, number, { from: number; to: number }, number, number][] = [
    ["aFastStepA", "aFastRiseA", STEADY_RATE, FAST_MARKS.steady, 1, 0.5],
    ["aFastStepB", "aFastRiseB", FAST_RATE, FAST_MARKS.fast, -1, n ? 0.75 : 0.5],
  ];
  marks.forEach(([stepName, riseName, rate, span, below, share], i) => {
    const step = point(span.from + (span.to - span.from) * share, rate * span.from);
    const rise = point(span.to, rate * (span.from + (span.to - span.from) / 2));
    s.put(stepName, { x: step[0], y: step[1] - below * s.g * (n && below < 0 ? STEP_LIFT_NARROW : STEP_LIFT), value: 1, alpha: 0 });
    s.put(riseName, { x: rise[0] + s.g * SIDE_GAP, y: rise[1], value: rate, alpha: 0 });
    for (const name of [stepName, riseName]) s.cue(FIRST_AT + (3 + i) * EACH, name, "alpha", 1);
  });
  const [partsA, partsB] = [calcOf(STEADY_RATE, PATH), calcOf(FAST_RATE, PLAIN)];
  const low = pt(n, 0, 86)[1];
  s.formula("aFastCalcA", n ? [pt(n, 27, 0)[0], low] : point(FAST_CALC.steady.t, FAST_CALC.steady.v), partsA, s.t.calc, { alpha: 0 });
  s.formula("aFastCalcB", n ? [pt(n, 73, 0)[0], low] : point(FAST_CALC.fast.t, FAST_CALC.fast.v), partsB, s.t.calc, { alpha: 0 });
  for (const name of ["aFastCalcA", "aFastCalcB"]) s.cue(FIRST_AT + 4 * EACH, name, "alpha", 1);
  return s.built();
}

// --- the steps ---

const raw = (id: string, layout: StepLayout, hero: string[], build: (n: boolean) => Built): Raw => ({ id, layout, hero, wide: build(false), narrow: build(true) });

const RAWS: Raw[] = [
  raw("dials", "solo", ["road", "car", "odo", "speedo"], dials),
  raw("cover", "pair", ["road", "car", "odo", "speedo"], cover),
  raw("kmh", "pair", ["speedo", "road", "car"], kmh),
  raw("letters", "pair", ["tab", "road", "car"], letters),
  raw("function", "pair", [...RECORD_NAMES, "tab"], fn),
  raw("graph", "pair", ["pathGraph", "tab"], graph),
  raw("faster", "solo", ["pathGraph", "aCarPath", "car"], faster),
];

function finish(r: Raw): Step<Items> {
  const over = { ...r.narrow.pose };
  for (const name of Object.keys(r.wide.pose)) if (!(name in over)) over[name] = { alpha: 0 };
  return {
    id: r.id,
    pose: r.wide.pose as unknown as Pose<Items>,
    cues: r.wide.cues,
    narrow: over as unknown as Pose<Items>,
    narrowCues: r.narrow.cues,
    layout: r.layout,
    hero: r.hero,
  };
}

export const STEPS_ONE: Step<Items>[] = RAWS.map(finish);

// --- the items of their own ---

const NUMBER_OF = (tone: Tone): Item => numberOf(tone, "center", (value: number) => String(value));
const FORMULAS = ["aCoverCalcA", "aCoverCalcB", ...KMH_NAMES, ...RECORD_NAMES, "aGraphCalc", "aFastCalcA", "aFastCalcB"];

export const ITEMS_ONE: Items = {
  aCarPath: carOf(PATH),
  aOdoName: labelOf(PLAIN, "center"),
  aSpeedoName: labelOf(PLAIN, "center"),
  aUnitOdo: labelOf(PATH, "center"),
  aUnitRoad: labelOf(PATH, "left"),
  aUnitSec: labelOf(TIME, "center"),
  aUnitMsA: labelOf(SPEED, "left"),
  aUnitMsB: labelOf(SPEED, "left"),
  aUnitDial: labelOf(SPEED, "center"),
  aUnitKmh: labelOf(SPEED, "center"),
  aRowT: labelOf(TIME, "center"),
  aRowS: labelOf(PATH, "center"),
  aSteep: labelOf(SPEED, "left"),
  aCarSteady: labelOf(PATH, "left"),
  aCarFast: labelOf(PLAIN, "left"),
  aGraphStep: NUMBER_OF(TIME),
  aGraphRise: NUMBER_OF(PATH),
  aFastStepA: NUMBER_OF(TIME),
  aFastRiseA: NUMBER_OF(PATH),
  aFastStepB: NUMBER_OF(TIME),
  aFastRiseB: NUMBER_OF(PLAIN),
  ...Object.fromEntries(STAMPS.map((name) => [name, NUMBER_OF(TIME)])),
  ...Object.fromEntries(MARKS.map((name) => [name, dotOf(PATH)])),
  ...Object.fromEntries(FORMULAS.map((name) => [name, formulaOf(PLAIN)])),
  ...TIES,
};

export const ACTS_ONE: Record<string, Act<Items>> = {};

export const LINKS_ONE: Link<Items>[] = [];

// the reading of a dial where a tie would end on it, kept for the steps that tie to it
export const DIAL_READING = dialReading;
export const DIAL_AT = dialAt;
