import { plain } from "@/scenes/chaos/speedNumber";
import { itemOf, plated, widthOf, wrapText } from "@/scenes/chaos/speedShapes";
import type { Shape } from "@/scenes/chaos/speedShapes";
import {
  ACCEL,
  FIELD,
  PATH,
  PLAIN,
  QUIET,
  SIZES,
  SPEED,
  TEXT_PX,
  TIME,
  accelPoint,
  arrived,
  dialReading,
  dialUnit,
  formulaOf,
  frameArea,
  gapTable,
  graphEdge,
  limTex,
  lineCell,
  liveTex,
  pathPoint,
  placeIn,
  plotIn,
  shown,
  speedEnds,
  speedPoint,
  speedupWay,
  tablePose,
  texOf,
  tieOf,
  unitsOf,
} from "@/scenes/chaos/speedShared";
import type { Edge, Frame, Part, Tone, Values } from "@/scenes/chaos/speedShared";
import { word } from "@/scenes/chaos/speedText";
import { arrowOf } from "@/scenes/stage/arrow";
import type { Point } from "@/scenes/stage/geometry";
import { labelOf, numberOf } from "@/scenes/stage/items";
import { fit, spaceOf } from "@/scenes/stage/place";
import { pixelsOf } from "@/scenes/stage/type";
import type { Act, Cue, Items, Link, Pose, Read, Step, StepLayout } from "@/scenes/stage/types";
import { ACCEL_PIECES, BRAKE_DROP, BRAKE_STOP, CALC, GAPS_SECONDS, SPEEDUP_GAIN, STEP_IDS, brakeSpeed, brakeWay, meanAfter, speedupSpeed } from "@/systems/derivative";

/**
 * steps 16 to 22 of the page on the derivative (derivative, again, every, tangent, notations, accel, three): the steps, the items
 * of their own, their acts and their links, in the shape the page file takes. an own item's name starts with `c` and a
 * capital (cTie, cNote), so it cannot meet the name of an item of another group. the shared items are in speedShared.ts.
 * the act `car` is the control `which` of the step three: 0 the braking car, 1 the speeding-up car.
 * every step is built twice, for the wide field and the narrow one, from the frames of docs/story-pack-6/layout.md
 */
const FIRST = 15;
const LAST = 22;
const CAR_START = 0;

type Both = { wide: Frame; narrow: Frame };
type Em = readonly [number, number];
type Vals = Record<string, number | string>;
type Built = { pose: Record<string, Vals>; cues: Cue<Items>[] };
type Raw = { id: string; layout: StepLayout; hero: string[]; build: (s: Sheet) => void };
type Below = "none" | "numbers" | "name";

const CHAR_W = 0.45;
const HALF = 0.5;
const SIDE = 1;

// the text rows, in the heights of a label: a gap is this many label heights
const GAP_TEXTS = 1.25;
// the size of a calculation line in pixels; the main record of a step is the main text size itself (scale 1)
const CALC_PX = 14;
// a tie is short when it is under this share of the field width
const TIE_SHARE = 1 / 6;
// the clear space between a tie and the text it ends at, in pixels
const TIE_PAD_PX = 5;
// where the record `ds/dt` stands right of the top of the axis of speed, in pixels: clear of the name of that axis
const RATE_PX = 150;
// the least height of a row of a table, in number heights
const ROW_LEAST = 1.2;
const ROW_MOST = 2.4;
const ROWS_ALL = 4;

// the numbers of the chapter that the steps point at
const AT_TWO = BRAKE_STOP / 2;
const TEN = brakeSpeed(AT_TWO);
const AT_ONE = 1;
const FIFTEEN = brakeSpeed(AT_ONE);
const MOMENTS = BRAKE_STOP + 1;
const STEP_BACK = AT_TWO + 1;
const FN_SPEEDUP = 3;

// the cues of a step that builds up: when the first tie is drawn, the time between ties, and how long one takes
const TIE_FIRST = 1.2;
const TIE_GAP = 0.7;
const TIE_OVER = 0.5;
// the room over a table of gaps for what the table writes over itself, in label heights: head labels of up to two lines, the side label, and the gaps between
const HEAD_ROOM = 4.2;
// the room over a vertical axis that its name takes, and the room of a calc row, in pixels of the stage
const MARGIN_SHARE = 0.03;

const TIES: Items = {};

// a graph's window values are 0 where a pose leaves them out, and the helpers of the shared graphs read them as given
const NO_WINDOW: Values = { k: 1, w: 0, h: 0, tMin: 0, tMax: 0, vMin: 0, vMax: 0, tStep: 0, vStep: 0 };
const windowed = (p: Values): Values => ({ ...NO_WINDOW, ...p });
const onPath = (p: Values, t: number, v: number): Point => pathPoint(windowed(p), t, v);
const onSpeed = (p: Values, t: number, v: number): Point => speedPoint(windowed(p), t, v);
const onAccel = (p: Values, t: number, v: number): Point => accelPoint(windowed(p), t, v);
const endsOfSpeed = (p: Values) => speedEnds(windowed(p));

// --- the sheet: the poses and the cues of one step on one width, with the helpers that place an item and tie two items ---

function sheet(n: boolean) {
  const pose: Record<string, Vals> = {};
  const cues: Cue<Items>[] = [];
  const text = n ? TEXT_PX.narrow : TEXT_PX.wide;
  const field = n ? FIELD.narrow : FIELD.wide;
  const px = (v: number): number => unitsOf(n, v);
  const em = px(text.main);
  const gap = px(text.label) * GAP_TEXTS;
  // the right edge of the stage, where the words of an action stand clear of a graph
  const edge = field.offset * 2 + field.w;
  const at = (fr: Both): Frame => (n ? fr.narrow : fr.wide);
  const area = (fr: Both) => frameArea(n, at(fr));
  const middle = (fr: Both): Point => {
    const a = area(fr);
    return [a.x, a.y];
  };
  const place = (fr: Both, size: { w: number; h: number }) => placeIn(n, at(fr), size);
  /** the room around a plot that its text takes: `names` when the name of the vertical axis stands over it, `below` what stands under the time axis (the item draws the names) */
  const edgeOf = (names: boolean, below: Below): Edge => {
    const full = graphEdge(n);
    const numbers = graphEdge(n, 0.6, { names: false, times: true });
    const bare = graphEdge(n, 0.6, { names: false, times: false });
    return { ...full, t: names ? full.t : numbers.t, b: below === "name" ? full.b : below === "numbers" ? numbers.b : bare.b };
  };
  /** the plot of a frame; `rows` above 0 keeps the room of the name of the vertical axis */
  const plot = (fr: Both, rows: number, below: Below) => plotIn(n, at(fr), edgeOf(rows > 0, below));
  /** a table that fills a frame under `up` stage units of labels: its rows are as high as the frame leaves for `rows` rows, no lower than a row of text asks and no higher than two and a half */
  const tableIn = (fr: Both, cols: number, up: number, rows = ROWS_ALL) => {
    const a = area(fr);
    const t = tablePose(n, at(fr), cols, ROWS_ALL);
    const row = Math.min(px(text.number * ROW_MOST), Math.max((a.h - up) / rows, px(text.number * ROW_LEAST)));
    return { x: t.x, y: a.y + a.h / 2 - up - 2 * row, k: 1, pitch: t.pitch, rowGap: row };
  };
  const put = (name: string, vals: Vals): void => {
    pose[name] = vals;
  };
  const cue = (time: number, item: string, prop: string, to: number, over?: number): void => {
    cues.push({ at: time, item, prop, to, over });
  };
  /** a formula at a centre: its tex is read each frame, so the colours in it follow the theme; `size` is its characters and its rows of text */
  const formula = (name: string, centre: Point, scale: number, tex: () => string, size: Em, extra: Vals = {}): void => {
    pose[name] = liveTex({ x: centre[0], y: centre[1], w: size[0] * CHAR_W * em * scale, h: size[1] * em * scale, scale, ...extra }, tex);
  };
  /** a formula as large as its frame holds, at most `most` times the main text size */
  const formulaIn = (name: string, fr: Both, tex: () => string, size: Em, most: number, extra: Vals = {}): void => {
    const a = area(fr);
    formula(name, [a.x, a.y], Math.min(most, a.w / (size[0] * CHAR_W * em), a.h / (size[1] * em)), tex, size, extra);
  };
  /** the point of a formula that stands this far from its centre, in text heights */
  const part = (name: string, off: Em): Point => {
    const e = pose[name];
    const unit = Number(e.scale) * em;
    return [Number(e.x) + off[0] * unit, Number(e.y) + off[1] * unit];
  };
  /** whether a tie between these two points is short: under a sixth of the field width */
  const short = (a: Point, b: Point): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < field.w * TIE_SHARE;
  /** a tie, on the wide stage only (the phone has none) and only when it is short; its ends are the points given */
  const tie = (name: string, from: string, fromAt: Point, to: string, toAt: Point, tone: Tone): void => {
    if (n || !short(fromAt, toAt)) return;
    if (!(name in TIES)) TIES[name] = tieOf(from, to, tone);
    pose[name] = { dx0: fromAt[0] - Number(pose[from].x), dy0: fromAt[1] - Number(pose[from].y), dx1: toAt[0] - Number(pose[to].x), dy1: toAt[1] - Number(pose[to].y), draw: 0 };
  };
  /** the ties named that are posed are drawn one after the other, in the order of the list */
  const chain = (names: string[], first = TIE_FIRST): void => {
    names.filter((name) => name in pose).forEach((name, i) => cue(first + i * TIE_GAP, name, "draw", 1, TIE_OVER));
  };
  const built = (): Built => ({ pose, cues });
  const calc = CALC_PX / text.main;
  return { n, gap, em, px, text, field, calc, edge, edgeOf, area, middle, place, plot, tableIn, put, cue, formula, formulaIn, part, tie, chain, built };
}
type Sheet = ReturnType<typeof sheet>;

const both = (wide: Frame, narrow: Frame): Both => ({ wide, narrow });

/** the record of a derivative with its value, `s` in the colour of the way and `t` in the colour of time */
const derParts = (value: string): Part[] => [["\\frac{d"], ["s", PATH], ["}{d"], ["t", TIME], ["} = "], [value, SPEED]];
const derOf = (value: string): string => texOf(derParts(value), "");
const signs = (s: string): string => s.replace(/−/g, "-").replace(/×/g, "\\times ").replace(/÷/g, "\\div ");
/** a line of calculation as tex, its result in the colour of the quantity it is */
const calcTex = (line: string, tone: Tone): string => {
  const cut = line.lastIndexOf("= ") + 2;
  return texOf([[signs(line.slice(0, cut))], [signs(line.slice(cut)), tone]], "");
};

// --- step 16, derivative ---

// the record of the derivative at the left with the limit above it and the words under it, the dial at the right
const LIM_FRAME = both([8, 42, 25, 39], [8, 92, 6, 24]);
const DER_FRAME = both([8, 42, 42, 58], [8, 92, 26, 42]);
const DIAL_FRAME = both([58, 92, 4, 96], [8, 92, 54, 99]);
// the characters and rows of the record of a limit and of a derivative, and where their parts stand from the centre, in text heights
const LIM_SIZE: Em = [15, 2.6];
const DER_SIZE: Em = [8, 2.2];
const DER_UNDER: Em = [-1.35, -1.2];
const DER_END: Em = [1.4, 0];
// the words under the record stand this far under its lower part, in pixels, and a tie that ends at a label stops this far over its middle
const BY_DROP_PX = 26;
const BY_STOP_PX = 10;

function derivative(s: Sheet): void {
  s.formula("limF", s.middle(LIM_FRAME), s.calc, () => limTex(shown(TEN)), LIM_SIZE, { side: SIDE });
  s.formula("derF", s.middle(DER_FRAME), 1, () => derOf(shown(TEN)), DER_SIZE);
  const dial = s.place(DIAL_FRAME, SIZES.speedo);
  s.put("speedo", { ...dial, v: TEN });
  // the words stand right under the lower part of the record, so the tie from it to them is straight
  const under = s.part("derF", DER_UNDER);
  const by: Point = [under[0], under[1] - s.px(s.text.label * HALF + BY_DROP_PX)];
  s.put("cBy", { x: by[0], y: by[1], text: word("by.time") });
  const unit = dialUnit(dial);
  s.put("cUnit", { x: unit[0], y: unit[1], text: word("unit.ms") });
  s.tie("cTieBy", "derF", under, "cBy", [by[0], by[1] + s.px(s.text.label * HALF + BY_STOP_PX)], TIME);
  // the limit stands right over the derivative: one short tie joins the two records
  const [limAt, derAt] = [s.middle(LIM_FRAME), s.middle(DER_FRAME)];
  s.tie("cTieLim", "limF", [limAt[0], limAt[1] - LIM_SIZE[1] * s.em * s.calc * HALF - s.px(TIE_PAD_PX)], "derF", [derAt[0], derAt[1] + DER_SIZE[1] * s.em * HALF + s.px(TIE_PAD_PX)], PLAIN);
  // the tie from the 10 to the reading of the dial is far longer than a sixth of the field: `tie` leaves it out
  s.tie("cTieSpeed", "derF", s.part("derF", DER_END), "speedo", dialReading(dial), SPEED);
  s.chain(["cTieLim", "cTieBy", "cTieSpeed"]);
}

// --- step 17, again ---

const AGAIN_AFTER = both([3, 37, 3, 42], [2, 49, 2, 34]);
const AGAIN_BEFORE = both([39, 73, 3, 42], [51, 98, 2, 34]);
const AGAIN_LINE = both([4, 96, 66, 95], [4, 96, 64, 94]);
const AGAIN_DIAL = both([75, 98, 3, 42], [30, 70, 76, 98]);
const AGAIN_ROWS = 2;
const AGAIN_SPAN = 3;
const AGAIN_LO = FIFTEEN - AGAIN_SPAN;
const AGAIN_HI = FIFTEEN + AGAIN_SPAN;
const AGAIN_COLS = { wide: 3, narrow: 2 };
// the record stands this far over the ring at 15, in pixels, and its tie ends this far over the ring, between the two numbers beside it
const RING_UP_PX = { wide: 80, narrow: 64 };
const RING_STOP_PX = 14;
const REC_STOP_PX = 4;

function again(s: Sheet): void {
  const slim = s.n ? 1 : 0;
  const up = s.px(s.text.label * HEAD_ROOM);
  const cols = s.n ? AGAIN_COLS.narrow : AGAIN_COLS.wide;
  const shape = { rows: AGAIN_ROWS, early: 1, slim, nameHeads: 1, nameSide: s.n ? 0 : 1 };
  s.put("tabAfter", { ...s.tableIn(AGAIN_AFTER, cols, up, AGAIN_ROWS + 1), ...shape });
  s.put("tabBefore", { ...s.tableIn(AGAIN_BEFORE, cols, up, AGAIN_ROWS + 1), ...shape });
  const nl = { ...s.place(AGAIN_LINE, SIZES.numLine), lo: AGAIN_LO, hi: AGAIN_HI, tick: 1, early: 1, after: AGAIN_ROWS, before: AGAIN_ROWS, hole: 1, every: 1 };
  s.put("numLine", nl);
  if (!s.n) {
    const dial = s.place(AGAIN_DIAL, SIZES.speedo);
    s.put("speedo", { ...dial, v: FIFTEEN, side: SIDE });
    const unit = dialUnit(dial);
    s.put("cUnit", { x: unit[0], y: unit[1], text: word("unit.ms") });
  }
  // the record stands right over the ring at 15, between the two rows of points, and one short tie runs down to the ring
  const ring = lineCell(nl, FIFTEEN);
  const rec: Point = [ring[0], ring[1] + s.px(s.n ? RING_UP_PX.narrow : RING_UP_PX.wide)];
  s.formula("derF", rec, 1, () => derOf(shown(FIFTEEN)), DER_SIZE);
  s.tie("cTieRing", "derF", [rec[0], rec[1] - s.em * DER_SIZE[1] * HALF - s.px(REC_STOP_PX)], "numLine", [ring[0], ring[1] + s.px(RING_STOP_PX)], PLAIN);
  s.chain(["cTieRing"]);
}

// --- step 18, every ---

const EVERY_PATH = both([4, 97, 3, 40], [4, 97, 2, 38]);
const EVERY_SPEED = both([4, 97, 55, 98], [4, 97, 52, 99]);
// the first drop line comes in at this time, and the next ones this long after it
const DROP_FIRST = 1;
const DROP_GAP = 0.8;
const DROP_OVER = 0.6;
const DROP_STOP_PX = 10;
const DROP_STOP_LEAST = 1.2;
const DROP_HEAD_PX = 5;
const DROP_HEAD_LEAST = 0.8;
const TAG_SIDE_PX = 8;
const CUT_CLEAR_PX = 3;
const TAG_UP_PX = 10;
const ARROW_WEIGHT = 1;
// the arrow of an action starts this far under the axis of the graph over it and ends this far over the name of the axis under it, in pixels; its words stand this far right of it
const ARROW_START_PX = 8;
const ARROW_END_PX = 4;
const ARROW_WORDS_PX = 14;
// the arrow of the step every stands at this moment of the path graph, wide and narrow
const ARROW_AT = { wide: 1.5, narrow: 0.5 };
// the room over the first point of the speed graph for its value, in pixels, so the value stands clear of the name of the axis
const POINT_ROOM_PX = 30;
const RATE_NAME = "ds/dt";

/** the vertical window of the speed graph that leaves `room` pixels over the speed 20 when the plot is `height` pixels high */
const roomed = (top: number, height: number, room: number): number => Math.ceil((top * height) / (height - room));

function every(s: Sheet): void {
  const gp = { ...s.plot(EVERY_PATH, 1, "none"), noTimes: 1, nameV: 1, dots: MOMENTS };
  const base = s.plot(EVERY_SPEED, 1, "name");
  const gs = { ...base, noTimes: 0, nameV: 1, nameT: 1, vMax: roomed(brakeSpeed(0), base.h * s.field.unit, POINT_ROOM_PX) };
  s.put("pathGraph", gp);
  s.put("speedGraph", gs);
  // the arrow of the action stands in the gap between the graphs, its words on a plate right of it, and the drop lines run behind the plate
  const sTop = endsOfSpeed(gs).value;
  const ax = onPath(gp, s.n ? ARROW_AT.narrow : ARROW_AT.wide, 0)[0];
  const [from, to] = [onPath(gp, 0, 0)[1] - s.px(ARROW_START_PX), sTop[1] + s.px(s.text.label + ARROW_END_PX * 2)];
  s.put("cArrowA", { x0: ax, y0: from, x1: ax, y1: to });
  const words: Point = [ax + s.px(ARROW_WORDS_PX), (from + to) / 2];
  s.put("cDiffA", { x: words[0], y: words[1], text: word("diff.name") });
  s.put("cDrops", { px: gp.x, py: gp.y, pw: gp.w, ph: gp.h, sx: gs.x, sy: gs.y, sw: gs.w, sh: gs.h, sv: gs.vMax, lx: words[0], ly: words[1], n: 0 });
  for (let m = 1; m <= MOMENTS; m += 1) {
    const time = DROP_FIRST + (m - 1) * DROP_GAP;
    s.cue(time, "cDrops", "n", m, DROP_OVER);
    s.cue(time, "speedGraph", "dots", m, DROP_OVER);
  }
  s.put("cRate", { x: sTop[0] + s.px(RATE_PX), y: sTop[1] + s.px(s.text.label * HALF + TAG_UP_PX / 2), value: 0 });
}

// --- step 19, tangent ---

const TAN_FRAME = both([3, 97, 9, 97], [3, 97, 6, 98]);
// the live slope appears when the graph has grown to its size: it stands over the top of the plot by a share of the plot's height, which a graph on its way makes too small
const SLOPE_AT = 1.2;
const TAN_AT = 3.8;
const TAN_OVER = 3;
const TAN_ENTER = 0.5;
const TAN_TIE = 4.6;
// the small graph of the speed stands inside the plot, from this moment to that one and from the time axis up to this way, wide stage only
const MINI_SPAN: [number, number] = [2.5, 3.9];
const MINI_TOP = 24;
// it stands this far over the time axis of the plot, in pixels, so its own numbers and the axis marks are clear; it needs this much height to be read
const MINI_LIFT_PX = 44;
const MINI_LEAST_PX = 80;
// the record stands left of the tangent at this way, wide and narrow, this many pixels clear of it; the pale number stands this far over its line, at its left end
const TAN_RECORD_AT = { wide: 36, narrow: 29 };
const TAN_RECORD_GAP_PX = 20;
const TAN_GHOST_AT = 0.08;
const TAN_GHOST_UP_PX = 32;
// the name of the tangent stands left of the upper end of the line, this far clear of it, in pixels
const TAN_NAME_GAP_PX = 8;
const TAN_NAME_DROP_PX = 14;
const GRAPH_TOP = brakeWay(BRAKE_STOP);
const GHOST_ALPHA = 0.5;

/** the slope of the line from the point of the moment 2 to the point of a later moment: at that moment itself it is the speed */
const slopeTo = (to: number): number => (to > AT_TWO ? meanAfter(brakeWay, AT_TWO, to - AT_TWO) : brakeSpeed(AT_TWO));

function tangent(s: Sheet): void {
  const g = { ...s.plot(TAN_FRAME, 1, "name"), nameV: 1, nameT: 1, pair: 1, from: AT_TWO, to: STEP_BACK, secant: 1, ext: 1, trail: 1, trailAt: STEP_BACK, ghost: 1, ghostFrom: AT_TWO, ghostTo: STEP_BACK };
  s.put("pathGraph", g);
  s.cue(TAN_ENTER, "pathGraph", "to", AT_TWO, TAN_OVER);
  // the small graph of the speed: its box is the part of the plot under the curve, above the time axis and its marks
  const [floor, ceiling] = [onPath(g, 0, 0)[1] + s.px(MINI_LIFT_PX), onPath(g, 0, MINI_TOP)[1]];
  if (!s.n && (ceiling - floor) * s.field.unit >= MINI_LEAST_PX) {
    const [left, right] = [onPath(g, MINI_SPAN[0], 0)[0], onPath(g, MINI_SPAN[1], 0)[0]];
    s.put("speedGraph", { x: (left + right) / 2, y: (floor + ceiling) / 2, w: right - left, h: ceiling - floor, dots: MOMENTS, mark: 1, to: AT_TWO, side: SIDE });
  } else s.put("speedGraph", { alpha: 0 });
  s.put("cSlope", { alpha: 0 });
  s.cue(SLOPE_AT, "cSlope", "alpha", 1);
  // every spot on the tangent line through the point of the moment 2: the way at a moment, the moment at a way
  const perWay = onPath(g, 0, 1)[1] - onPath(g, 0, 0)[1];
  const lineAt = (way: number): Point => onPath(g, AT_TWO + (way - brakeWay(AT_TWO)) / TEN, way);
  const ghostWay = brakeWay(AT_TWO) + slopeTo(STEP_BACK) * (TAN_GHOST_AT - AT_TWO);
  const first = onPath(g, TAN_GHOST_AT, ghostWay);
  s.put("cSlope0", { x: first[0], y: first[1] + s.px(TAN_GHOST_UP_PX), value: slopeTo(STEP_BACK), alpha: GHOST_ALPHA });
  // the name stands at the upper end of the line, left of it, clear of the line along the whole height of its plate
  // on the phone it stands lower, under the live slope that stands over the top of the plot
  const topEnd = onPath(g, 0, GRAPH_TOP)[1] - (s.n ? s.px(TAN_NAME_DROP_PX) : 0);
  const plate = s.px(s.text.label * HALF + TIE_PAD_PX);
  const nameX = lineAt(GRAPH_TOP - (plate + (s.n ? s.px(TAN_NAME_DROP_PX) : 0)) / perWay)[0] - s.px(TAN_NAME_GAP_PX);
  s.put("cTan", { x: nameX, y: topEnd, text: word("tangent.name"), alpha: 0 });
  // the record stands left of the tangent at the height `at`, clear of the curve under it, and one short tie joins it to the line
  const at = s.n ? TAN_RECORD_AT.narrow : TAN_RECORD_AT.wide;
  const [wide, half] = [DER_SIZE[0] * CHAR_W * s.em, (DER_SIZE[1] * s.em) / 2];
  const rec: Point = [lineAt(at - half / perWay)[0] - s.px(TAN_RECORD_GAP_PX) - wide / 2, onPath(g, 0, at)[1]];
  s.formula("derF", rec, 1, () => derOf(shown(TEN)), DER_SIZE, { alpha: 0 });
  s.tie("cTieTan", "derF", [rec[0] + wide / 2 + s.px(TIE_PAD_PX), rec[1]], "pathGraph", lineAt(at), SPEED);
  s.cue(TAN_AT, "derF", "alpha", 1);
  s.cue(TAN_AT, "cTan", "alpha", 1);
  s.chain(["cTieTan"], TAN_TIE);
}

// --- step 20, notations ---

// wide: the three records in a row, the lines of their meaning wrapped under them in three columns, then one bracket under the columns; narrow: three rows, the record at the left, its meaning at the right
const NOTE_FRAMES: Both[] = [
  both([3, 33, 3, 17], [3, 27, 2, 17]),
  both([34, 66, 3, 17], [3, 27, 19.5, 34.5]),
  both([67, 97, 3, 17], [3, 27, 37, 52]),
];
const MEAN_FRAMES: Both[] = [
  both([3, 33, 18, 36], [30, 97, 2, 17.5]),
  both([34, 66, 18, 36], [30, 97, 19.5, 35]),
  both([67, 97, 18, 36], [30, 97, 37, 52.5]),
];
const NOTES_GRAPH = both([2, 98, 47, 98], [3, 97, 56, 99]);
// the bracket under the three columns: its height in percent of the field from the top, and the share of the field its ends stand in from the sides
const BRACE_Y = 38;
const BRACE_SIDE = 4;
const NOTE_MOST = 1;
const NOTE_SIZES: Em[] = [[3, 2.2], [2, 1.3], [2, 1.7]];
const NOTE_NAMES = ["cNotA", "cNotB", "cNotC"];
const MEAN_NAMES = ["cMeanA", "cMeanB", "cMeanC"];
const MEAN_IDS = ["note.frac", "note.prime", "note.dot"];
const GROUP_NAMES = ["cGroupA", "cGroupB", "cGroupC"];
const NOTE_ENTER = 0.8;
const NOTE_EACH = 0.8;
// the stem of the bracket ends this far under the 10 at the tangent, in pixels
const STEM_STOP_PX = 12;

const noteTex = (i: number): string => {
  if (i === 0) return texOf([["\\frac{d"], ["s", PATH], ["}{d"], ["t", TIME], ["}"]], "");
  return i === 1 ? texOf([["s", PATH], ["'"]], "") : texOf([["\\dot{"], ["s", PATH], ["}"]], "");
};

// the phone: the rows are as tall as their wrapped meaning (a line of the meaning is about this many label heights wide per character, with slack for the breaks), from the top margin, a gap between rows; the graph under them needs this height to be read
const NOTE_TOP_PX = 8;
const NOTE_ROW_GAP_PX = 8;
const CHAR_SHARE_NOTE = 0.62;
const WRAP_SLACK = 1.25;
const MEAN_LINE = 1.3;
const NOTES_GRAPH_LEAST_PX = 120;
const NOTES_GRAPH_NARROW_SIDES: [number, number] = [3, 97];

/** the phone's three rows, record at the left and meaning at the right; gives the frame the rows leave to the graph, in percent */
function stackNotes(s: Sheet): Frame {
  const high = s.field.h * s.field.unit;
  const mean = s.area(MEAN_FRAMES[0]);
  const widthPx = mean.w * s.field.unit;
  let cursor = NOTE_TOP_PX;
  NOTE_NAMES.forEach((name, i) => {
    const chars = Math.max(1, Math.floor(widthPx / (s.text.label * CHAR_SHARE_NOTE)));
    const lines = Math.ceil((word(MEAN_IDS[i]).length * WRAP_SLACK) / chars);
    const text = lines * s.text.label * MEAN_LINE;
    const row = Math.max(text, NOTE_SIZES[i][1] * s.text.main);
    const record = s.area(NOTE_FRAMES[i]);
    s.formula(name, [record.x, s.field.h - s.px(cursor + row / 2)], 1, () => noteTex(i), NOTE_SIZES[i]);
    s.put(MEAN_NAMES[i], { x: mean.x - mean.w / 2, y: s.field.h - s.px(cursor + (row - text) / 2), w: mean.w, left: 1 });
    s.put(GROUP_NAMES[i], {});
    cursor += row + NOTE_ROW_GAP_PX;
  });
  return [NOTES_GRAPH_NARROW_SIDES[0], NOTES_GRAPH_NARROW_SIDES[1], (cursor / high) * PERCENT, 99];
}

function notations(s: Sheet): void {
  const frame: Frame = s.n ? stackNotes(s) : NOTES_GRAPH.wide;
  const room = ((99 - frame[2]) / PERCENT) * s.field.h * s.field.unit;
  const tenAt: Point = [0, 0];
  if (!s.n || room >= NOTES_GRAPH_LEAST_PX) {
    const g = { ...plotIn(s.n, frame, s.edgeOf(true, "name")), nameV: 1, nameT: 1, pair: 1, from: AT_TWO, to: AT_TWO, secant: 1, ext: 1, side: SIDE };
    s.put("pathGraph", g);
    const ten = onPath(g, AT_TWO + (GRAPH_TOP - brakeWay(AT_TWO)) / TEN, GRAPH_TOP);
    [tenAt[0], tenAt[1]] = [ten[0], ten[1] + s.gap];
    s.put("cTen", { x: tenAt[0], y: tenAt[1], value: TEN });
  } else {
    s.put("pathGraph", { alpha: 0 });
    s.put("cTen", { alpha: 0 });
  }
  if (!s.n) {
    NOTE_NAMES.forEach((name, i) => {
      s.formulaIn(name, NOTE_FRAMES[i], () => noteTex(i), NOTE_SIZES[i], NOTE_MOST);
      // the lines of the meaning hang from the top of their frame, centred in a column
      const mean = s.area(MEAN_FRAMES[i]);
      s.put(MEAN_NAMES[i], { x: mean.x, y: mean.y + mean.h / 2, w: mean.w, left: 0 });
      s.put(GROUP_NAMES[i], {});
    });
  }
  // one bracket under the three columns with a stem down to the 10 at the tangent, on the wide stage only
  if (!s.n) {
    const row = s.area(both([BRACE_SIDE, 100 - BRACE_SIDE, BRACE_Y, BRACE_Y], [0, 0, 0, 0]));
    s.put("cBrace", { x0: row.x - row.w / 2, x1: row.x + row.w / 2, by: row.y, sx: tenAt[0], ey: tenAt[1] + s.px(s.text.number * HALF + STEM_STOP_PX), alpha: 0 });
    s.cue(NOTE_ENTER + NOTE_EACH * NOTE_NAMES.length, "cBrace", "alpha", 1);
  }
}

// --- step 21, accel ---

const ACCEL_GRAPH_F = both([2, 47, 3, 97], [2, 98, 1, 38]);
// the table and the lines under it stand at the left edge of this frame on the wide stage; on the phone they stand under the graph, centred
const ACCEL_TABLE = both([50, 97, 3, 50], [2, 98, 39, 67]);
const ACCEL_CALC_NARROW = both([2, 98, 68, 84], [2, 98, 68, 84]);
// the record stands this far from the bottom edge of the phone, in pixels, so it stays inside the picture
const ACCEL_REC_FLOOR_PX = 6;
const VT_COLS_SLIM = 2;
const VT_HEAD_ROOM_SLIM = 2.4;
// the record stands at the height of the point of the line of the graph at this speed, so its tie to the line is level
const REC_SPEED = 1.6;
// the room over the table for its head labels, in label heights, and between calc lines in calc heights
const VT_HEAD_ROOM = 3.2;
const CALC_PITCH = 1.8;
const CALC_PAD_PX = 8;
const ACCEL_GAPS = [ACCEL_PIECES[0], ACCEL_PIECES[1], GAPS_SECONDS[1]];
const ACCEL_FALL = -BRAKE_DROP;
const REC_SIZE: Em = [8, 2.2];
const REC_TONES: Tone[] = [SPEED, SPEED, ACCEL];
// the time each row of the table comes in, and the time between rows
const ROW_FIRST = 1;
const ROW_GAP = 2;
const ROW_OVER = 0.5;
const CALC_LAG = 1;
const REC_LAG = 1;
// the label of the run stands this far under it, in pixels, clear of the name of the axis over it and of the line under it
const DT_UNDER_PX = { wide: 26, narrow: 22 };
// where along the run it stands: the line under the run leaves it furthest at its right end
const DT_ALONG = { wide: 0.75, narrow: 0.5 };
const DV_SIDE = 1.2;

// the table of the speed's changes: the shared table of gaps, with the heads and tones of this step
const VT_HEADS = ["Δt", "Δv", "Δv ÷ Δt"];
const VT_DATA: string[][] = ACCEL_GAPS.map((g) => [shown(g), shown(brakeSpeed(g) - brakeSpeed(0)), shown((brakeSpeed(g) - brakeSpeed(0)) / g)]);
// the side label of the table is never shown (its pose leaves `nameSide` at 0): the table names its heads only
const VT = gapTable(() => VT_DATA, VT_HEADS, [TIME, SPEED, ACCEL], { heads: ["col.gap", "col.vchange", "col.vrate"], side: () => "col.gap" });
const VT_COLS = 3;

const CALC_NAMES = ["cCalcA", "cCalcB", "cCalcC"];

function accel(s: Sheet): void {
  const first = ACCEL_GAPS[0];
  const gs = { ...s.plot(ACCEL_GRAPH_F, 1, "name"), nameV: 1, nameT: 1, pair: 1, to: first, secant: 1, to2: first, tri2: 1 };
  s.put("speedGraph", gs);
  const frame = s.area(ACCEL_TABLE);
  const recSpeed = onSpeed(gs, (brakeSpeed(0) - REC_SPEED) / BRAKE_DROP, REC_SPEED);
  const recHalf = (REC_SIZE[1] * s.em) / 2;
  // the calc lines stand in the room between the table (or the top of it, on the phone) and the record, left-aligned at the table on the wide stage
  const [calcTop, calcBottom] = s.n ? [frameTop(s.area(ACCEL_CALC_NARROW)), frameTop(s.area(ACCEL_CALC_NARROW)) - s.area(ACCEL_CALC_NARROW).h] : [frame.y - frame.h / 2 - s.px(CALC_PAD_PX), recSpeed[1] + recHalf + s.px(CALC_PAD_PX)];
  const pitch = Math.min(s.px(CALC_PX * CALC_PITCH), (calcTop - calcBottom) / CALC_NAMES.length);
  const recW = REC_SIZE[0] * CHAR_W * s.em;
  const left = frame.x - frame.w / 2;
  // on the phone the table is slim: the gap and the change over the gap, in two columns
  const table = { ...s.tableIn(ACCEL_TABLE, s.n ? VT_COLS_SLIM : VT_COLS, s.px(s.text.label * (s.n ? VT_HEAD_ROOM_SLIM : VT_HEAD_ROOM))), rows: 0, nameHeads: 1, slim: s.n ? 1 : 0 };
  s.put("cTable", table);
  ACCEL_GAPS.forEach((g, i) => {
    const time = ROW_FIRST + i * ROW_GAP;
    s.cue(time, "cTable", "rows", i + 1, ROW_OVER);
    s.cue(time, "cTable", "lit", i + 1, ROW_OVER);
    if (i > 0) s.cue(time, "speedGraph", "to", g, ROW_OVER);
  });
  CALC.accel.forEach((line, i) => {
    const w = line.length * CHAR_W * s.em * s.calc;
    const centre: Point = [s.n ? frame.x : left + w / 2, calcTop - (i + HALF) * pitch];
    s.formula(CALC_NAMES[i], centre, s.calc, () => calcTex(line, REC_TONES[i]), [line.length, 1], { alpha: 0 });
    s.cue(ROW_FIRST + (i === 0 ? 0 : ROW_GAP) + CALC_LAG, CALC_NAMES[i], "alpha", 1);
  });
  const record = (): string => texOf([["\\frac{d"], ["v", SPEED], ["}{d"], ["t", TIME], ["} = "], [signs(plain(ACCEL_FALL)), ACCEL]], "");
  const recAt: Point = s.n ? [frame.x, recHalf + s.px(ACCEL_REC_FLOOR_PX)] : [left + recW / 2, recSpeed[1]];
  s.formula("cRecord", recAt, 1, record, REC_SIZE, { alpha: 0 });
  const recordAt = ROW_FIRST + ROW_GAP + CALC_LAG + REC_LAG;
  s.cue(recordAt, "cRecord", "alpha", 1);
  s.tie("cTieRec", "cRecord", [left - s.px(TIE_PAD_PX), recSpeed[1]], "speedGraph", recSpeed, ACCEL);
  s.chain(["cTieRec"], recordAt + ROW_OVER);
  const [leg, drop] = [onSpeed(gs, first / 2, brakeSpeed(0)), onSpeed(gs, first, (brakeSpeed(0) + brakeSpeed(first)) / 2)];
  const along = onSpeed(gs, first * (s.n ? DT_ALONG.narrow : DT_ALONG.wide), brakeSpeed(0));
  // the run is named only after the second point has come to rest, so the point never passes under its number
  s.put("cDt", { x: along[0], y: leg[1] - s.px(s.n ? DT_UNDER_PX.narrow : DT_UNDER_PX.wide), value: 0, alpha: 0 });
  s.cue(ROW_FIRST + (ACCEL_GAPS.length - 1) * ROW_GAP + ROW_OVER, "cDt", "alpha", 1);
  s.put("cDv", { x: drop[0] + s.gap * DV_SIDE, y: drop[1], value: 0 });
}

/** the top edge of a frame area: its centre and half its height */
const frameTop = (a: { y: number; h: number }): number => a.y + a.h / 2;

// --- step 22, three ---

const THREE_SIDES: [number, number] = [2, 98];
const PERCENT = 100;
const PATH_TOP: [number, number] = [GRAPH_TOP, speedupWay(BRAKE_STOP) + BRAKE_STOP];
const SPEED_TOP: [number, number] = [brakeSpeed(0), speedupSpeed(BRAKE_STOP) + BRAKE_DROP];
const ACCEL_LOW: [number, number] = [ACCEL_FALL - BRAKE_DROP / 2, 0];
const ACCEL_HIGH: [number, number] = [BRAKE_DROP / 2, (SPEEDUP_GAIN * 3) / 2];
const ACCEL_STEP: [number, number] = [BRAKE_DROP, SPEEDUP_GAIN];
const PATH_FN: [number, number] = [0, FN_SPEEDUP];
// the calculations of the speeding-up car stand over the rises of its first two seconds: this share of the second from the start of the rise, this many pixels over the line
const THREE_CALC_AT = 0.35;
const THREE_CALC_UP_PX = 18;
const SCAN_ENTER = 1.2;
// the arrow of an action starts this far under the axis of the graph over it and ends this far over the plot under it; the moment of the plots at which it stands, wide and narrow
const ARROW_START_THREE_PX = 6;
const ARROW_END_THREE_PX = 3;
const ARROW_AT_THREE = { wide: 1.5 };
const ARROW_EDGE_PX = 6;
const STACK_GAP_PX = 12;

/** the three frames of the step, one under the other from the top margin to the bottom one: every plot is as high as what the field leaves, so the three are alike */
function stackFrames(s: Sheet): Frame[] {
  const high = s.field.h * s.field.unit;
  const margin = MARGIN_SHARE * high;
  const [top, bare, low] = [s.edgeOf(true, "none"), s.edgeOf(true, "none"), s.edgeOf(true, "name")];
  // the wide stage has a gap between the frames for the words of the action; on the phone the words stand in the row of the name of the axis under them
  const gap = s.n ? 0 : STACK_GAP_PX;
  const plotH = (high - 2 * margin - 3 * top.t - 2 * bare.b - low.b - 2 * gap) / 3;
  const tall = top.t + plotH + bare.b;
  const spans: [number, number][] = [[margin, margin + tall], [margin + tall + gap, margin + 2 * tall + gap], [margin + 2 * (tall + gap), high - margin]];
  return spans.map(([from, to]): Frame => [THREE_SIDES[0], THREE_SIDES[1], (from / high) * PERCENT, (to / high) * PERCENT]);
}

function three(s: Sheet): void {
  const [fp, fs, fa] = stackFrames(s);
  const gp = { ...plotIn(s.n, fp, s.edgeOf(true, "none")), noTimes: 1, nameV: 1, vMin: 0, vMax: PATH_TOP[0] };
  const gs = { ...plotIn(s.n, fs, s.edgeOf(true, "none")), noTimes: 1, nameV: 1 };
  const ga = { ...plotIn(s.n, fa, s.edgeOf(true, "name")), nameV: 1, nameT: 1 };
  s.put("pathGraph", gp);
  s.put("speedGraph", gs);
  s.put("accelGraph", ga);
  s.put("cScan", { x1: gp.x, y1: gp.y, w1: gp.w, h1: gp.h, x2: gs.x, y2: gs.y, w2: gs.w, h2: gs.h, x3: ga.x, y3: ga.y, w3: ga.w, h3: ga.h, alpha: 0 });
  s.cue(SCAN_ENTER, "cScan", "alpha", 1);
  // an arrow down in each gap between two graphs with the name of the action on a plate right of it, level with the middle of the gap
  // on the phone the words stand at the right edge, clear of the names of the axes, which start at the left: the arrow is as far left of them as their length asks
  const wordsPx = word("diff.name").length * s.text.label * CHAR_SHARE_NOTE + 2 * ARROW_WORDS_PX;
  const gaps: [string, string, Vals, Vals][] = [
    ["cArrowA", "cDiffA", gp, gs],
    ["cArrowB", "cDiffB", gs, ga],
  ];
  for (const [arrow, label, upper, lower] of gaps) {
    const x = s.n ? s.field.w - s.px(wordsPx + ARROW_EDGE_PX) : onPath(gp, ARROW_AT_THREE.wide, 0)[0];
    const [from, to] = [Number(upper.y) - Number(upper.h) / 2 - s.px(ARROW_START_THREE_PX), Number(lower.y) + Number(lower.h) / 2 + s.px(ARROW_END_THREE_PX)];
    s.put(arrow, { x0: x, y0: from, x1: x, y1: to });
    s.put(label, { x: x + s.px(ARROW_WORDS_PX), y: (from + to) / 2, text: word("diff.name") });
  }
  // the speeding-up car: one line over each of the first two rises of its speed
  const speedUp = { ...gs, vMax: SPEED_TOP[1] };
  CALC.three.forEach((line, i) => {
    const rise = onSpeed(speedUp, i + THREE_CALC_AT, speedupSpeed(i) + (SPEEDUP_GAIN * THREE_CALC_AT));
    s.formula(CALC_NAMES[i], [rise[0], rise[1] + s.px(THREE_CALC_UP_PX)], s.calc, () => calcTex(line, SPEED), [line.length, 1], { alpha: 0 });
  });
}

// --- the steps ---

const RAWS: Raw[] = [
  { id: STEP_IDS[FIRST], layout: "source", hero: ["derF", "limF", "speedo"], build: derivative },
  { id: STEP_IDS[FIRST + 1], layout: "pair", hero: ["tabAfter", "tabBefore", "numLine", "speedo", "derF"], build: again },
  { id: STEP_IDS[FIRST + 2], layout: "pair", hero: ["pathGraph", "speedGraph"], build: every },
  { id: STEP_IDS[FIRST + 3], layout: "solo", hero: ["pathGraph", "speedGraph"], build: tangent },
  { id: STEP_IDS[FIRST + 4], layout: "source", hero: [...NOTE_NAMES, "pathGraph"], build: notations },
  { id: STEP_IDS[FIRST + 5], layout: "pair", hero: ["speedGraph", "cTable", "cCalcA", "cCalcB", "cCalcC", "cRecord"], build: accel },
  { id: STEP_IDS[FIRST + 6], layout: "stack", hero: ["pathGraph", "speedGraph", "accelGraph"], build: three },
];

const CAR_STEP = STEP_IDS[LAST - 1];

// each record of the step notations and the line of its meaning are one group: its members show only while the group is posed
const GROUPS: Record<string, string[]> = Object.fromEntries(GROUP_NAMES.map((name, i) => [name, [NOTE_NAMES[i], MEAN_NAMES[i]]]));

function finish(r: Raw): Step<Items> {
  const [wide, narrow] = [sheet(false), sheet(true)];
  r.build(wide);
  r.build(narrow);
  for (const sheetOf of [wide, narrow]) {
    for (const [name, members] of Object.entries(GROUPS)) if (members.some((m) => m in sheetOf.built().pose)) sheetOf.put(name, {});
  }
  const [w, n] = [wide.built(), narrow.built()];
  const over = { ...n.pose };
  for (const name of Object.keys(w.pose)) if (!(name in over)) over[name] = { alpha: 0 };
  return {
    id: r.id,
    pose: w.pose as unknown as Pose<Items>,
    cues: w.cues,
    narrow: over as unknown as Pose<Items>,
    narrowCues: n.cues,
    layout: r.layout,
    hero: r.hero,
    ...(r.id === CAR_STEP ? { acts: ["car"] } : {}),
  };
}

export const STEPS_THREE: Step<Items>[] = RAWS.map(finish);

// --- the items of their own ---

const group = (members: string[]): Items[string] => ({ kind: "group", members });

// the drops of the step every: a line with an arrow down from each point of the path graph to the point of the speed graph at the same moment
// the line stops short of the point by `DROP_STOP_PX`; the value of the point stands above and right of it; a line that runs under the plate of the words of the action (`lx` its left end, `ly` its middle) is cut where the plate stands
const cDrops = itemOf(["x", "y", "k", "px", "py", "pw", "ph", "sx", "sy", "sw", "sh", "sv", "lx", "ly", "n"], (ctx, p) => {
  const { st } = ctx;
  const shapes: Shape[] = [];
  const [top, low] = [{ x: p.px, y: p.py, w: p.pw, h: p.ph }, { x: p.sx, y: p.sy, w: p.sw, h: p.sh, vMax: p.sv }];
  const [stop, side, up, pad, head] = [fit(st, DROP_STOP_LEAST, DROP_STOP_PX), fit(st, 0, TAG_SIDE_PX), fit(st, 0, TAG_UP_PX), spaceOf(st).pad, fit(st, DROP_HEAD_LEAST, DROP_HEAD_PX)];
  const labelH = pixelsOf(st, "label") / st.unit;
  const clear = pad + fit(st, 0, CUT_CLEAR_PX);
  // the places the lines are cut: behind the plate of the words of the action, and behind the row over the speed graph where the name of its axis and the record `ds/dt` stand
  const cuts: { x0: number; x1: number; top: number; bottom: number }[] = [
    { x0: p.lx - clear, x1: p.lx + widthOf(ctx, word("diff.name"), "label") + clear, top: p.ly + labelH / 2 + clear, bottom: p.ly - labelH / 2 - clear },
    { x0: p.sx - p.sw / 2 - clear, x1: p.sx - p.sw / 2 + fit(st, 0, RATE_PX) + clear, top: p.sy + p.sh / 2 + fit(st, 0.6, 4) + labelH + clear, bottom: p.sy + p.sh / 2 },
  ];
  for (let m = 0; m <= BRAKE_STOP; m += 1) {
    const from = onPath(top, m, brakeWay(m));
    const tip = onSpeed(low, m, brakeSpeed(m));
    const end: Point = [tip[0], tip[1] + stop];
    const a = arrived(p.n, m);
    const pieces: [Point, Point][] = [];
    let cursor = from[1];
    for (const c of cuts.filter((r) => from[0] >= r.x0 && from[0] <= r.x1).sort((r, q) => q.top - r.top)) {
      if (c.top < cursor) pieces.push([[from[0], cursor], [from[0], c.top]]);
      cursor = Math.min(cursor, c.bottom);
    }
    if (cursor > end[1]) pieces.push([[from[0], cursor], end]);
    for (const [start, finish] of pieces) shapes.push({ kind: "line", pts: [start, finish], tone: PLAIN, a });
    shapes.push({ kind: "line", pts: [[end[0] - head, end[1] + head * 2], end, [end[0] + head, end[1] + head * 2]], tone: PLAIN, a });
    const value = plain(brakeSpeed(m));
    const flip = tip[0] + side + widthOf(ctx, value, "number") > st.x0 + st.w - fit(st, 0, TAG_SIDE_PX / 2);
    shapes.push({ kind: "text", s: value, at: [flip ? tip[0] - side : tip[0] + side, tip[1] + up], align: flip ? "right" : "left", tone: SPEED, a });
  }
  return shapes;
});

// a text wrapped to the width `w` at the size of a label, its lines hanging from the height `y`, centred on `x`, or from `x` on the left when `left` is 1
const LINE_SPACING = 1.3;
const meanOf = (id: string) =>
  itemOf(["x", "y", "k", "w", "left"], (ctx, p) => {
    const { st } = ctx;
    const high = (pixelsOf(st, "label") / st.unit) * LINE_SPACING;
    return wrapText(ctx, word(id), "label", p.w).map((line, i): Shape => ({ kind: "text", s: line, at: [p.x, p.y - high * (i + HALF)], align: p.left >= HALF ? "left" : "center", tone: PLAIN, role: "label" }));
  });

// the bracket under the three columns of the step notations, its ends turned up, with a stem down to the number it points at
const BRACE_TICK_PX = 6;
const BRACE_HEAD_PX = 5;
const cBrace = itemOf(["x", "y", "k", "x0", "x1", "by", "sx", "ey"], ({ st }, p) => {
  const [tick, head] = [fit(st, 0, BRACE_TICK_PX), fit(st, 0, BRACE_HEAD_PX)];
  return [
    { kind: "line", pts: [[p.x0, p.by + tick], [p.x0, p.by], [p.x1, p.by], [p.x1, p.by + tick]], tone: SPEED },
    { kind: "line", pts: [[p.sx, p.by], [p.sx, p.ey]], tone: SPEED },
    { kind: "line", pts: [[p.sx - head, p.ey + head * 2], [p.sx, p.ey], [p.sx + head, p.ey + head * 2]], tone: SPEED },
  ];
});

const SCAN_LEAST = 1.6;
const SCAN_PX = 10;
const DOT_PX = 4;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
/** a number on the moving line with one decimal and a point, so it stays short (10.4, 17.2) */
const one = (v: number): string => String(Number(v.toFixed(1)));

/**
 * the line of the moment `t` through the three graphs of the step three, with the point it meets on each and the number there:
 * the places of the graphs are in the pose, and the windows of the graphs, the moment and the car (0 or 1) are given by links
 */
const cScan = itemOf(["x", "y", "k", "x1", "y1", "w1", "h1", "x2", "y2", "w2", "h2", "x3", "y3", "w3", "h3", "t", "car", "pMax", "sMax", "aMin", "aMax"], (ctx, p) => {
  const { st } = ctx;
  const m = clamp(p.car);
  const graphs: { at: Values; point: (g: Values, t: number, v: number) => Point; low: number; high: number; value: number; tone: Tone }[] = [
    { at: { x: p.x1, y: p.y1, w: p.w1, h: p.h1, vMax: p.pMax }, point: onPath, low: 0, high: p.pMax, value: (1 - m) * brakeWay(p.t) + m * speedupWay(p.t), tone: PATH },
    { at: { x: p.x2, y: p.y2, w: p.w2, h: p.h2, vMax: p.sMax }, point: onSpeed, low: 0, high: p.sMax, value: (1 - m) * brakeSpeed(p.t) + m * speedupSpeed(p.t), tone: SPEED },
    { at: { x: p.x3, y: p.y3, w: p.w3, h: p.h3, vMin: p.aMin, vMax: p.aMax }, point: onAccel, low: p.aMin, high: p.aMax, value: (1 - m) * ACCEL_FALL + m * SPEEDUP_GAIN, tone: ACCEL },
  ];
  const shapes: Shape[] = [];
  const gapPx = fit(st, SCAN_LEAST, SCAN_PX);
  for (const g of graphs) {
    const dot = g.point(g.at, p.t, g.value);
    shapes.push({ kind: "line", pts: [g.point(g.at, p.t, g.low), g.point(g.at, p.t, g.high)], tone: QUIET });
    shapes.push({ kind: "dot", at: dot, r: DOT_PX, tone: g.tone });
    // the number stands right of the point, and left of it where it would leave the picture
    const number = one(g.value);
    const left = dot[0] + gapPx + widthOf(ctx, number, "number") > st.x0 + st.w - gapPx / 2;
    plated(ctx, shapes, number, [left ? dot[0] - gapPx : dot[0] + gapPx, dot[1]], g.tone, 1, left ? "right" : "left", "number");
  }
  return shapes;
});

const cLabels: Items = {
  cBy: labelOf(PLAIN, "center"),
  cUnit: labelOf(SPEED, "center"),
  cDiffA: labelOf(PLAIN, "left"),
  cDiffB: labelOf(PLAIN, "left"),
  cTan: labelOf(SPEED, "right"),
};

const DT_NAME = "Δt";
const DV_NAME = "Δv";
const SLOPE_NAME = "Δs ÷ Δt = ";

export const ITEMS_THREE: Items = {
  ...Object.fromEntries(Object.entries(GROUPS).map(([name, members]) => [name, group(members)])),
  ...cLabels,
  ...Object.fromEntries(MEAN_NAMES.map((name, i) => [name, meanOf(MEAN_IDS[i])])),
  cBrace,
  ...Object.fromEntries([...NOTE_NAMES, ...CALC_NAMES, "cRecord"].map((name) => [name, formulaOf(PLAIN)])),
  cRate: numberOf(SPEED, "right", () => RATE_NAME),
  cSlope: numberOf(SPEED, "right", (v: number) => `${SLOPE_NAME}${shown(v)}`),
  cSlope0: numberOf(SPEED, "left", shown),
  cTen: numberOf(SPEED, "left", shown),
  cDt: numberOf(TIME, "center", () => DT_NAME),
  cDv: numberOf(SPEED, "left", () => DV_NAME),
  cArrowA: arrowOf(PLAIN, ARROW_WEIGHT),
  cArrowB: arrowOf(PLAIN, ARROW_WEIGHT),
  cDrops,
  cTable: VT.item,
  cScan,
  ...TIES,
};

// --- the act and the links ---

/** the car of the step three: 0 brakes, 1 speeds up; every window and function that depends on the car goes with it */
const lerpTo = (pair: [number, number], v: number): number => pair[0] + (pair[1] - pair[0]) * v;

export const ACTS_THREE: Record<string, Act<Items>> = {
  car: {
    start: CAR_START,
    pose: (v) => ({
      pathGraph: { fn: lerpTo(PATH_FN, v), vMax: lerpTo(PATH_TOP, v) },
      speedGraph: { fn: v, vMax: lerpTo(SPEED_TOP, v) },
      accelGraph: { fn: v, vMin: lerpTo(ACCEL_LOW, v), vMax: lerpTo(ACCEL_HIGH, v), vStep: lerpTo(ACCEL_STEP, v) },
      cCalcA: { alpha: v },
      cCalcB: { alpha: v },
    }),
  },
};

// the moment of the line of the step three goes from 0 to 4 and back without a stop: it is the clock, so it never restarts with the step
const SCAN_SECONDS = 8;
const scanTime = (read: Read<Items>): number => BRAKE_STOP * (1 - Math.abs(2 * read.loop(SCAN_SECONDS) - 1));
const SLOPE_GAP = 0.8;
// the live slope stands this share of the height of the plot over its top edge: about 22 pixels on the wide stage and 16 on the phone, so it is inside the picture and clear of the line
const SLOPE_RISE_SHARE = 0.09;
const PLOT_PROPS = ["x", "y", "w", "h", "k", "tMin", "tMax", "vMin", "vMax", "tStep", "vStep"];
const graphOf = (read: Read<Items>, item: string): Values => Object.fromEntries(PLOT_PROPS.map((name) => [name, read.value(item, name)]));
const slopeGraph = (read: Read<Items>): Values => graphOf(read, "pathGraph");

export const LINKS_THREE: Link<Items>[] = [
  { item: "cSlope", prop: "value", of: (read) => slopeTo(read.value("pathGraph", "to")) },
  {
    item: "cSlope",
    prop: "x",
    // fixed, at the farthest place the line reaches the top of the plot, and over that top: clear of the name of the axis at the left and of every position of the line
    of: (read) => onPath(slopeGraph(read), AT_TWO + (GRAPH_TOP - brakeWay(AT_TWO)) / slopeTo(STEP_BACK), GRAPH_TOP)[0] - SLOPE_GAP,
  },
  { item: "cSlope", prop: "y", of: (read) => onPath(slopeGraph(read), AT_TWO, GRAPH_TOP)[1] + SLOPE_RISE_SHARE * read.value("pathGraph", "h") },
  { item: "cScan", prop: "t", of: scanTime },
  { item: "cScan", prop: "car", of: (read) => read.value("speedGraph", "fn") },
  { item: "cScan", prop: "pMax", of: (read) => read.value("pathGraph", "vMax") },
  { item: "cScan", prop: "sMax", of: (read) => read.value("speedGraph", "vMax") },
  { item: "cScan", prop: "aMin", of: (read) => read.value("accelGraph", "vMin") },
  { item: "cScan", prop: "aMax", of: (read) => read.value("accelGraph", "vMax") },
];
