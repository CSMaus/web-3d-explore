import { AFTER, FIELD, PATH, PLAIN, SIZES, SPEED, TEXT_PX, TIME, afterCell, arrived, dialUnit, formulaOf, frameArea, graphEdge, inColour, limTex, lineCell, liveTex, liveWith, pathPoint, placeIn, plotIn, shown, tablePose, texOf, tieOf, tieStop, unitsOf, zoomPoint } from "@/scenes/chaos/speedShared";
import type { Edge, Frame, Part, Tone, Values } from "@/scenes/chaos/speedShared";
import { itemOf, wrapText } from "@/scenes/chaos/speedShapes";
import type { Shape } from "@/scenes/chaos/speedShapes";
import { word } from "@/scenes/chaos/speedText";
import { labelOf, numberOf } from "@/scenes/stage/items";
import { fit } from "@/scenes/stage/place";
import { pixelsOf } from "@/scenes/stage/type";
import type { Act, Cue, Items, Link, Pose, Step } from "@/scenes/stage/types";
import { BRAKE_STOP, brakeSpeed, brakeWay } from "@/systems/derivative";

/**
 * steps 8 to 15 of the page on the derivative (brake, ask, delta, zero, shorter, before, squeeze, limit): the steps, the items
 * of their own, their acts and their links, in the shape the page file takes. an own item's name starts with `b` and a
 * capital (bTable, bMark), so it cannot meet the name of an item of another group. the shared items are in speedShared.ts.
 * the act `eps` is the control `near` of the step squeeze, whose values are 3, 0.3 and 0.03.
 * every item stands in a frame of the field that docs/story-pack-6/layout.md gives in percent, placed with the helpers of
 * speedShared.ts; every step is built by one function for both widths, so what differs between them is in the frame tables.
 * axis names and the labels of a table are drawn by the items (`nameV`, `nameT`, `nameHeads`, `nameSide`); a tie stays only where it is short
 */
type Pt = [number, number];
type Pose1 = Record<string, number | string>;
type PoseMap = Record<string, Pose1>;
/** the poses are built as plain records of numbers and texts; the engine checks them by name when the scene is defined */
const posed = (map: PoseMap): Pose<Items> => map as unknown as Pose<Items>;

const sizeFor = (narrow: boolean) => (narrow ? TEXT_PX.narrow : TEXT_PX.wide);
/** stage units that this many pixels come to on the stage of a width */
const px = (narrow: boolean, n: number): number => unitsOf(narrow, n);
const mid = (narrow: boolean, frame: Frame): Pt => {
  const a = frameArea(narrow, frame);
  return [a.x, a.y];
};
const at = (p: Values): Pt => [p.x, p.y];
const fieldOf = (narrow: boolean) => (narrow ? FIELD.narrow : FIELD.wide);

// pixels and shares that place text beside the picture it names
const BESIDE_PX = 6;
const NUMBER_ROW_PX = 22;
const LEG_LIFT_PX = 16;
const GAP_PX = 4;
const NAME_GAP_PX = 4;
const NEQ_GAP_PX = 12;
// the size of a line of calculation in pixels, and of the record `0 ÷ 0 = ?`; the main record of a step is the main size of the stage
const CALC_PX = 14;
const ZERO_PX = { wide: 20, narrow: 18 };
// the widest a column of a table stands apart, and the tallest a row, in pixels: a table keeps its distances on a wide field
const PITCH_MOST_PX = 140;
const READ_PITCH_MOST_PX = 100;
const ROW_GAP_MOST_PX = 46;
// the height of a line of text in ems, and the lines of a fraction
const LINE_EM = 1.2;
const TALL = 2.2;
const PERCENT = 100;
// the outer columns and rows of a table of gaps stand so that the box that lights a column or a row, a little under a distance wider than its cell, ends at the edge of the frame
const FRAMED = 0.95;
// a tie is kept only when it is shorter than this share of the width of the field
const TIE_SHARE = 1 / 6;

// the widths of text in ems, as the formula font sets it: a digit, a point, any other letter, a sign with its spaces
const EM_DIGIT = 0.5;
const EM_POINT = 0.3;
const EM_LETTER = 0.6;
const EM_SIGN = 1.2;
const EM_EQUALS = 1.3;
const SIGN_EM: Record<string, number> = { "-": EM_SIGN, "\\div": EM_SIGN, "\\times": EM_SIGN, "=": EM_EQUALS, "\\neq": EM_EQUALS };
const emOf = (tex: string): number => SIGN_EM[tex] ?? [...tex.replace(/\\[a-zA-Z]+/g, "M").replace(/\s/g, "")].reduce((sum, ch) => sum + (ch === "." ? EM_POINT : /\d/.test(ch) ? EM_DIGIT : EM_LETTER), 0);
const emsOf = (parts: readonly Part[]): number => parts.reduce((sum, [tex]) => sum + emOf(tex), 0);

const num = (tex: string, tone?: Tone): Part => [tex, tone];
const MINUS: Part = ["-"];
const DIVIDE: Part = ["\\div"];
const TIMES: Part = ["\\times"];
const EQUALS: Part = ["="];
const UNKNOWN: Part = ["?"];

// the formulas of these steps as parts; a number is in the colour of what it stands for
const CALC_A: readonly Part[] = [num("30", PATH), MINUS, num("17.5", PATH), EQUALS, num("12.5", PATH)];
const CALC_B: readonly Part[] = [num("37.5", PATH), MINUS, num("30", PATH), EQUALS, num("7.5", PATH)];
const CALC_ASK: readonly Part[] = [num("30", PATH), DIVIDE, num("2", TIME), EQUALS, num("15", SPEED)];
const CALC_DELTA_T: readonly Part[] = [num("3", TIME), MINUS, num("2", TIME), EQUALS, num("1", TIME)];
const CALC_DELTA_Q: readonly Part[] = [num("7.5", PATH), DIVIDE, num("1", TIME), EQUALS, num("7.5", SPEED)];
const SECANT: readonly Part[] = [num("\\Delta s", PATH), DIVIDE, num("\\Delta t", TIME)];
const ZERO: readonly Part[] = [num("0", PATH), DIVIDE, num("0", TIME), EQUALS, UNKNOWN];
const SHORT_A: readonly Part[] = [num("0.975", PATH), TIMES, num("10"), EQUALS, num("9.75", AFTER)];
const SHORT_B: readonly Part[] = [num("0.09975", PATH), TIMES, num("100"), EQUALS, num("9.975", AFTER)];
const DT_PART: readonly Part[] = [num("\\Delta t", TIME)];
const DS_PART: readonly Part[] = [num("\\Delta s", PATH)];
const DT_EQ: readonly Part[] = [num("\\Delta t", TIME), EQUALS];
const DS_EQ: readonly Part[] = [num("\\Delta s", PATH), EQUALS];
const NEQ: readonly Part[] = [["\\neq"]];
const RISE_FIRST: readonly Part[] = [num("17.5", PATH)];
const RISE_SECOND: readonly Part[] = [num("12.5", PATH)];
const RISE_THIRD: readonly Part[] = [num("7.5", PATH)];
const RISE_LAST: readonly Part[] = [num("2.5", PATH)];
const LEG_TIME: readonly Part[] = [num("2", TIME)];
const LEG_WAY: readonly Part[] = [num("30", PATH)];

// the record of the limit, as tex, made when the engine reads it so its colours follow the theme: the shares of its width and height where the parts of it stand
const limitTex = (): string => limTex(inColour(SPEED, "10"));
const LIM_EM = 6.2;
const LIM_SUB = -0.32;
const LIM_FRACTION = -0.01;
const LIM_RESULT = 0.41;
const LIM_BELOW = 0.34;
const LIM_NAME_PX = 36;

// the windows of the graph of the way and of the zoom
const WINDOW_BRAKE = { tMin: 0, tMax: BRAKE_STOP, vMin: 0, vMax: 40, tStep: 1, vStep: 10 };
const WINDOW_GAP = { tMin: 2, tMax: 3, vMin: 30, vMax: 37.5, tStep: 1, vStep: 7.5 };
const WINDOW_AROUND = { tMin: 1, tMax: 3, vMin: 15, vMax: 40, tStep: 1, vStep: 5 };
const FIRST = 2;
const NEAR = 10;
const SECOND_STAGE = 3;
const TENTH = 0.1;
const HUNDREDTH = 0.01;
const ROWS = 5;
const MID = 2;
const GAPS = 3;
const SLIM_COLS = 2;
const TABLE_ROWS = 4;
const ROUND = 1000;
const LEG_AT = 8;
// the moment on the run of the step ask where its number stands, on each width: between the ladder's rises on the wide stage, left of the first on the narrow
const LEG_RUN = { wide: 1.5, narrow: 0.8 };
// the room right of a graph that text beside its last rise takes, in number heights, on each width
const RIGHT_BRAKE = { wide: 2.4, narrow: 2.4 };
const RIGHT_DELTA = { wide: 8.6, narrow: 2.2 };
const CALC_UNDER_PX = 12;
const CALC_PAIR_PX = 14;
const CALC_HALVES = 4;
const CALC_THIRDS = 3;

// ---------- the pieces every step is made of

const HIDDEN: Pose1 = { alpha: 0 };

/** the offsets of a tie that joins a point of one item to a point of another, given the places of the two items */
const link = (from: Pt, fromAt: Pt, to: Pt, toAt: Pt): Pose1 => ({ dx0: from[0] - fromAt[0], dy0: from[1] - fromAt[1], dx1: to[0] - toAt[0], dy1: to[1] - toAt[1], draw: 0 });

const widthOf = (narrow: boolean, parts: readonly Part[], size: number): number => px(narrow, emsOf(parts) * size);

/** the pose of a formula: its centre, its box from the parts, its size in pixels and its tex, made live so its colours follow the theme */
const tex = (narrow: boolean, where: Pt, parts: readonly Part[], size: number, extra: Pose1 = {}, lines = 1): Pose1 =>
  liveWith(liveTex({ x: where[0], y: where[1], w: widthOf(narrow, parts, size), h: px(narrow, LINE_EM * size * lines), scale: size / sizeFor(narrow).main }, () => texOf(parts)), extra);

/** the centre of a formula that stands to the right of a point, a few pixels from it */
const rightOf = (narrow: boolean, from: Pt, parts: readonly Part[], size: number): Pt => [from[0] + px(narrow, BESIDE_PX) + widthOf(narrow, parts, size) / 2, from[1]];

/** the plot area of a graph that fills a frame, with its window */
const plotOf = (narrow: boolean, frame: Frame, window: Record<string, number>, edge: Edge = graphEdge(narrow)): Values => ({ ...plotIn(narrow, frame, edge), ...window });

/** the room a graph keeps when the lines of calculation stand under its time axis on the wide stage and right of it */
const deltaEdge = (narrow: boolean): Edge => {
  const e = graphEdge(narrow, narrow ? RIGHT_DELTA.narrow : RIGHT_DELTA.wide);
  return { ...e, l: e.l + WIDE_NUMBERS_PX, b: e.b + (narrow ? 0 : CALC_UNDER_PX) };
};

/** the room over a table that its head labels (two lines of them, and over them the side label) take, in pixels */
const HEAD_LINES = { wide: 2, narrow: 3 };
const HEAD_SLACK_PX = 2;
// the room a graph's vertical numbers of up to four characters ("37.5") need left of its axis beyond the room of two, in pixels
const WIDE_NUMBERS_PX = 14;
const headRoom = (narrow: boolean, side: boolean): number => {
  const label = sizeFor(narrow).label;
  return HEAD_LINES[narrow ? "narrow" : "wide"] * label + NAME_GAP_PX + HEAD_SLACK_PX + (side ? NAME_GAP_PX + label : 0);
};

const WORD_IDS: Record<string, string> = { bUnitMs: "unit.ms", bLimName: "lim.name" };
const WORD_TONES: Record<string, Tone> = { bUnitMs: SPEED, bLimName: PLAIN };
const words = Object.fromEntries(Object.keys(WORD_IDS).map((name) => [name, labelOf(WORD_TONES[name], "center")]));
/** the pose of a label of the page: where it stands, and its approved text */
const said = (name: string, where: Pt): PoseMap => ({ [name]: { x: where[0], y: where[1], text: word(WORD_IDS[name]), alpha: 0 } });
// a label comes in once the items of the step before have left, so it never stands on one of them on the way
const LABEL_AT = 0.6;
const labelCues = (map: PoseMap): Cue<Items>[] => Object.keys(map).filter((name) => name in WORD_IDS).map((name) => fadeIn(name, LABEL_AT));

// ---------- the table of the readings of the braking car: one row for each moment, three columns; with `turn` at 1 the rows are columns

const TABLE_COLS = [(t: number) => t, brakeWay, brakeSpeed];
const TABLE_TONES = [TIME, PATH, SPEED];
const TABLE_HEADS = ["col.moment", "col.odo", "col.speedo"];
const TABLE_PITCH = 9;
const TABLE_ROW = 7;
const HEAD_SHARE = 0.36;
const ROW_MOST = 4;
const HEAD_GAP_LEAST = 0.6;
const HEAD_SEEN = 0.01;
const tableCell = (p: Values, row: number, col: number): Pt => (p.turn >= 1 ? [p.x + (row - MID) * p.pitch, p.y + (1 - col) * p.rowGap] : [p.x + (col - 1) * p.pitch, p.y + (MID - row) * p.rowGap]);
/** the readings: the numbers, and with `nameHeads` the head of each column from the page's words, over the column, or left of the rows of the turned table, wrapped to the room it has */
const bTable = itemOf(
  ["x", "y", "k", "pitch", "rowGap", "rows", "turn", "nameHeads", "headW"],
  (ctx, p) => {
    const shapes: Shape[] = [];
    for (let r = 0; r < ROWS; r += 1) {
      for (let col = 0; col < TABLE_COLS.length; col += 1) shapes.push({ kind: "text", s: shown(TABLE_COLS[col](r)), at: tableCell(p, r, col), tone: TABLE_TONES[col], a: arrived(p.rows, r) });
    }
    if (p.nameHeads >= HEAD_SEEN) {
      const { st } = ctx;
      const high = pixelsOf(st, "label") / st.unit;
      const gap = fit(st, HEAD_GAP_LEAST, NAME_GAP_PX);
      TABLE_HEADS.forEach((id, c) => {
        const [cx, cy] = tableCell(p, 0, c);
        if (p.turn >= 1) {
          const lines = wrapText(ctx, word(id), "label", p.headW - gap);
          const x = p.x - MID * p.pitch - p.pitch / 2 - p.headW / 2;
          lines.forEach((line, i) => shapes.push({ kind: "text", s: line, at: [x, cy + high * ((lines.length - 1) / 2 - i)], tone: TABLE_TONES[c], role: "label", a: p.nameHeads }));
        } else {
          const lines = wrapText(ctx, word(id), "label", p.pitch - gap);
          const top = cy + p.rowGap / 2 + gap;
          lines.forEach((line, i) => shapes.push({ kind: "text", s: line, at: [cx, top + high * (lines.length - i - 0.5)], tone: TABLE_TONES[c], role: "label", a: p.nameHeads }));
        }
      });
    }
    return shapes;
  },
  { rows: ROWS, pitch: TABLE_PITCH, rowGap: TABLE_ROW },
);

type ReadPose = { x: number; y: number; k: number; pitch: number; rowGap: number; turn: number; headW: number };

/** the pose values of the table of readings in a frame: the columns across it, with the room of their heads over it, or turned, with the room of the heads at its left */
function readingsIn(narrow: boolean, frame: Frame): ReadPose {
  const a = frameArea(narrow, frame);
  const number = sizeFor(narrow).number;
  if (!narrow) {
    const room = px(narrow, headRoom(narrow, false));
    const rowGap = Math.min((a.h - room) / ROWS, px(narrow, number * ROW_MOST));
    return { x: a.x, y: a.y - room / 2, k: 1, pitch: Math.min(a.w / TABLE_COLS.length, px(narrow, READ_PITCH_MOST_PX)), rowGap, turn: 0, headW: 0 };
  }
  const headW = a.w * HEAD_SHARE;
  const left = a.x - a.w / 2;
  return { x: left + headW + (a.w - headW) / 2, y: a.y, k: 1, pitch: (a.w - headW) / ROWS, rowGap: Math.min(a.h / TABLE_COLS.length, px(narrow, number * ROW_MOST)), turn: 1, headW };
}

// ---------- a table of gaps in a frame, with the room of its labels over it

/** the frame of the field that holds a rectangle of the stage: the inverse of `frameArea` */
const frameOf = (narrow: boolean, a: { x: number; y: number; w: number; h: number }): Frame => {
  const f = fieldOf(narrow);
  return [((a.x - a.w / 2 - f.offset) / f.w) * PERCENT, ((a.x + a.w / 2 - f.offset) / f.w) * PERCENT, (1 - (a.y + a.h / 2) / f.h) * PERCENT, (1 - (a.y - a.h / 2) / f.h) * PERCENT];
};

type GapPlace = { pose: { x: number; y: number; k: number; pitch: number; rowGap: number }; colX: (col: number) => number };

/**
 * a table of gaps in a frame with `above` pixels of room over it for the labels the item draws; `cols` is 3, or 2 for the form with
 * `slim` at 1. `colX` is the centre of a column (0 to 2). the outer columns stand at the edges of the frame and the rows are spread
 * over its height, so the table fills the frame it is given
 */
function gapPlace(narrow: boolean, frame: Frame, cols: number, above = 0): GapPlace {
  const a = frameArea(narrow, frame);
  const room = px(narrow, above);
  const inner = { x: a.x, y: a.y - room / 2, w: a.w, h: a.h - room };
  const base = tablePose(narrow, frameOf(narrow, inner), cols, TABLE_ROWS);
  const pose = { ...base, pitch: Math.min(inner.w / (cols - 1 + FRAMED), px(narrow, PITCH_MOST_PX)), rowGap: Math.min(inner.h / (TABLE_ROWS - 1 + FRAMED), px(narrow, ROW_GAP_MOST_PX)) };
  const half = cols === 2 ? pose.pitch / 2 : pose.pitch;
  return { pose, colX: (col) => pose.x + (col - 1) * half };
}

// ---------- the items of the group

/** a ring round a point of the graph in the colour of the speedometer, shown with `on` */
const bMark = itemOf(["x", "y", "k", "on"], (ctx, p) => [{ kind: "ring", at: [p.x, p.y], r: fit(ctx.st, 1.2, 10), tone: SPEED, weight: 2, a: p.on }]);

// the two points of the section of the step shorter: the first on the moment 2, the second on the moment `to` with the trail it has left from `trailAt`
const POINT_PX = 5;
const TRAIL_WEIGHT = 3;
const TRAIL_SAMPLES = 20;
const bPoints = itemOf(["x", "y", "k", "w", "h", "to", "trailAt", "on"], (_, p) => {
  const w = WINDOW_GAP;
  const spot = (t: number): Pt => [p.x + ((t - w.tMin) / (w.tMax - w.tMin) - 0.5) * p.w, p.y + ((brakeWay(t) - w.vMin) / (w.vMax - w.vMin) - 0.5) * p.h];
  const trail = Array.from({ length: TRAIL_SAMPLES + 1 }, (_x, i): Pt => spot(p.trailAt + ((p.to - p.trailAt) * i) / TRAIL_SAMPLES));
  return [
    { kind: "line", pts: trail, tone: AFTER, weight: TRAIL_WEIGHT, a: p.on },
    { kind: "dot", at: spot(FIRST), r: POINT_PX, tone: PATH, a: p.on },
    { kind: "dot", at: spot(p.to), r: POINT_PX, tone: AFTER, a: p.on },
  ];
});

export const ITEMS_TWO: Items = {
  ...words,
  bTable,
  bMark,
  bPoints,
  bCalcA: formulaOf(PLAIN),
  bCalcB: formulaOf(PLAIN),
  bCalcC: formulaOf(PLAIN),
  bRiseA: formulaOf(PLAIN),
  bRiseB: formulaOf(PLAIN),
  bRiseC: formulaOf(PLAIN),
  bRiseD: formulaOf(PLAIN),
  bLegT: formulaOf(PLAIN),
  bLegS: formulaOf(PLAIN),
  bNeq: formulaOf(PLAIN),
  bDt: formulaOf(PLAIN),
  bDs: formulaOf(PLAIN),
  bSecant: formulaOf(PLAIN),
  bZero: formulaOf(PLAIN),
  bDtNum: numberOf(TIME, "left", (v: number) => shown(Math.round(v * ROUND) / ROUND)),
  bDsNum: numberOf(PATH, "left", (v: number) => shown(Math.round(v * ROUND) / ROUND)),
  bTieLimT: tieOf("limF", "tabAfter", TIME),
  bTieLimR: tieOf("limF", "tabAfter", AFTER),
  bTieLimN: tieOf("limF", "numLine", SPEED),
};

// cues: the times and lengths of the entries of the steps, in seconds
const START = 0.3;
const SPAN = 2.5;
const SHORT = 0.5;
const grow = (item: string, prop: string, to: number, from: number, over = SPAN): Cue<Items> => ({ at: from, item, prop, to, over });
const fadeIn = (item: string, from: number): Cue<Items> => grow(item, "alpha", 1, from, SHORT);

// ---------- brake

type BrakeF = { graph: Frame; table: Frame; calc: Frame | null };
const BRAKE_WIDE: BrakeF = { graph: [42, 97, 3, 97], table: [3, 39, 5, 95], calc: null };
const BRAKE_NARROW: BrakeF = { graph: [3, 97, 2, 60], table: [3, 97, 71, 98], calc: [3, 97, 61, 70] };

const brakePose = (narrow: boolean): PoseMap => {
  const f = narrow ? BRAKE_NARROW : BRAKE_WIDE;
  const size = CALC_PX;
  const g = plotOf(narrow, f.graph, WINDOW_BRAKE, graphEdge(narrow, narrow ? RIGHT_BRAKE.narrow : RIGHT_BRAKE.wide));
  const rise = (r: number): Pt => pathPoint(g, r + 1, (brakeWay(r) + brakeWay(r + 1)) / 2);
  const table = readingsIn(narrow, f.table);
  const names = (r: number, parts: readonly Part[]): Pose1 => tex(narrow, rightOf(narrow, rise(r), parts, size), parts, size, HIDDEN);
  const c = f.calc ? frameArea(narrow, f.calc) : null;
  const calcAt = (n: number, parts: readonly Part[]): Pose1 => (c ? tex(narrow, [c.x + (n === 0 ? -c.w : c.w) / CALC_HALVES, c.y], parts, size, HIDDEN) : names(n === 0 ? 1 : 2, parts));
  return {
    pathGraph: { ...g, fn: 0, curve: 0, dots: 0, stairs: 0 },
    bTable: { ...table, rows: 0 },
    bRiseA: names(0, RISE_FIRST),
    bRiseB: names(BRAKE_STOP - 1, RISE_LAST),
    ...(narrow ? { bRiseC: names(1, RISE_SECOND), bRiseD: names(2, RISE_THIRD) } : {}),
    bCalcA: calcAt(0, CALC_A),
    bCalcB: calcAt(1, CALC_B),
  };
};

const BRAKE_CUES: Cue<Items>[] = [
  grow("pathGraph", "curve", 1, START, 1.5),
  grow("pathGraph", "dots", ROWS, START),
  grow("bTable", "rows", ROWS, START),
  grow("pathGraph", "stairs", BRAKE_STOP, 2.8),
  fadeIn("bRiseA", 3.8),
  fadeIn("bRiseB", 4.2),
  fadeIn("bCalcA", 4.6),
  fadeIn("bCalcB", 5),
];
const BRAKE_NARROW_CUES: Cue<Items>[] = [...BRAKE_CUES, fadeIn("bRiseC", 4), fadeIn("bRiseD", 4.4)];

// ---------- ask

type AskF = { graph: Frame; dial: Frame; calc: Frame | null };
const ASK_WIDE: AskF = { graph: [41, 97, 3, 97], dial: [3, 38, 3, 97], calc: null };
const ASK_NARROW: AskF = { graph: [3, 97, 2, 61], dial: [3, 48, 63, 98], calc: [50, 97, 63, 98] };
// where the reading of the dial stands under its hub, in its own units, and the room that it and the hub take under the arc, in pixels
const DIAL_HUB = 10;
const DIAL_READ = 4;
const HUB_PX = 7;
const READ_GAP_PX = 6;

const askPose = (narrow: boolean): PoseMap => {
  const f = narrow ? ASK_NARROW : ASK_WIDE;
  const [main, size] = [sizeFor(narrow).main, CALC_PX];
  const g = plotOf(narrow, f.graph, WINDOW_BRAKE);
  const point = pathPoint(g, FIRST, brakeWay(FIRST));
  const axis = pathPoint(g, LEG_RUN[narrow ? "narrow" : "wide"], 0);
  const rise = (r: number): Pt => pathPoint(g, r + 1, (brakeWay(r) + brakeWay(r + 1)) / 2);
  const [neqH, calcH] = [px(narrow, LINE_EM * main), px(narrow, LINE_EM * size)];
  const gap = px(narrow, NEQ_GAP_PX);
  // wide: the dial, the sign and the calculation are one column, centred, the room of the last two under the dial's own room; narrow: the sign and the calculation are one row beside the dial
  const room = SIZES.speedo.room?.(sizeFor(narrow)) ?? { l: 0, r: 0, t: 0, b: 0 };
  const dial = placeIn(narrow, f.dial, SIZES.speedo, narrow ? undefined : { ...room, b: room.b + (gap + neqH + gap + calcH) / unitsOf(narrow, 1) });
  const hubY = dial.y - DIAL_HUB * dial.k;
  const readY = hubY - Math.max(DIAL_READ * dial.k, px(narrow, HUB_PX + main / 2 + READ_GAP_PX));
  let neq: Pt;
  let calc: Pt;
  if (f.calc) {
    const c = frameArea(narrow, f.calc);
    const [calcW, neqW] = [widthOf(narrow, CALC_ASK, size), widthOf(narrow, NEQ, main)];
    const left = c.x - (neqW + gap + calcW) / 2;
    neq = [left + neqW / 2, c.y];
    calc = [left + neqW + gap + calcW / 2, c.y];
  } else {
    const neqY = readY - px(narrow, main / 2) - gap - neqH / 2;
    neq = [dial.x, neqY];
    calc = [dial.x, neqY - neqH / 2 - gap - calcH / 2];
  }
  return {
    pathGraph: { ...g, fn: 0, curve: 1, dots: ROWS, stairs: FIRST, from: 0, to: FIRST, pair: 1, secant: 0, tri: 0, mark: 0 },
    speedo: { ...dial, v: brakeSpeed(FIRST), second: 0, quiet: 0, alpha: 0 },
    bMark: { x: point[0], y: point[1], on: 0 },
    bLegT: tex(narrow, [axis[0], axis[1] + px(narrow, LEG_LIFT_PX)], LEG_TIME, size, HIDDEN),
    bLegS: tex(narrow, rightOf(narrow, pathPoint(g, FIRST, LEG_AT), LEG_WAY, size), LEG_WAY, size, HIDDEN),
    bRiseA: tex(narrow, rightOf(narrow, rise(0), RISE_FIRST, size), RISE_FIRST, size, { side: 1 }),
    bRiseB: tex(narrow, rightOf(narrow, rise(1), RISE_SECOND, size), RISE_SECOND, size, { side: 1 }),
    bCalcA: tex(narrow, calc, CALC_ASK, size, HIDDEN),
    bNeq: tex(narrow, neq, NEQ, main, HIDDEN),
    ...said("bUnitMs", [dialUnit(dial)[0], readY]),
  };
};

const ASK_CUES: Cue<Items>[] = [
  grow("speedo", "alpha", 1, LABEL_AT, SHORT),
  grow("pathGraph", "secant", 1, START, SHORT),
  grow("bMark", "on", 1, START, SHORT),
  grow("pathGraph", "tri", 1, 1.2, SHORT),
  fadeIn("bLegT", 1.5),
  fadeIn("bLegS", 2),
  fadeIn("bCalcA", 3),
  fadeIn("bNeq", 4),
];

// ---------- delta, zero

type GapF = { zoom: Frame; rows: Frame | null };
const DELTA_WIDE: GapF = { zoom: [3, 97, 3, 97], rows: null };
const DELTA_NARROW: GapF = { zoom: [3, 97, 2, 64], rows: [4, 96, 66, 98] };
const ZERO_NARROW: GapF = { zoom: [3, 97, 2, 76], rows: [4, 96, 78, 98] };
// the small graph is this share of the plot of the zoom, at its upper left, this far in from the axes
const MINI_SHARE = 0.3;
const MINI_LEFT_PX = 12;
const MINI_TOP_PX = 8;
// where the record of the step delta stands on the wide stage, as a share of the plot's width from the axis
const BLOCK_AT = 0.62;
const BLOCK_GAP_PX = 3;

const miniOf = (narrow: boolean, g: Values): Values => {
  const [w, h] = [g.w * MINI_SHARE, g.h * MINI_SHARE];
  return { x: g.x - g.w / 2 + px(narrow, MINI_LEFT_PX) + w / 2, y: g.y + g.h / 2 - px(narrow, MINI_TOP_PX) - h / 2, w, h, ...WINDOW_BRAKE };
};
const miniPose = (mini: Values): Pose1 => ({ ...mini, fn: 0, curve: 1, box: 1, boxFrom: FIRST, boxTo: SECOND_STAGE, noTimes: 1, noNums: 1, side: 1 });

/**
 * where the three lines of calculation and the record `Δs ÷ Δt` of the step delta stand: on the wide stage each beside its segment (the
 * first right of the rise, under its sign, the second right under the run, the record and its line inside the triangle just over the axis);
 * on the narrow one one under another, the record at the left of the third
 */
const calcSpots = (narrow: boolean, f: GapF, g: Values, rise: Pt): { calcS: Pt; calcT: Pt; secant: Pt; calcQ: Pt } => {
  const [main, size] = [sizeFor(narrow).main, CALC_PX];
  if (f.rows) {
    const a = frameArea(narrow, f.rows);
    const row = (n: number): number => a.y + a.h / CALC_THIRDS - (n * a.h) / CALC_THIRDS;
    const [sw, qw, gap] = [widthOf(narrow, SECANT, main), widthOf(narrow, CALC_DELTA_Q, size), 2 * px(narrow, GAP_PX)];
    const left = a.x - (sw + gap + qw) / 2;
    return { calcS: [a.x, row(0)], calcT: [a.x, row(1)], secant: [left + sw / 2, row(2)], calcQ: [left + sw + gap + qw / 2, row(2)] };
  }
  const floor = g.y - g.h / 2;
  const lineH = px(narrow, LINE_EM * size);
  const x = g.x + (BLOCK_AT - 0.5) * g.w;
  const calcQ: Pt = [x, floor + px(narrow, GAP_PX) + lineH / 2];
  return {
    calcS: [g.x + g.w / 2 + px(narrow, BESIDE_PX) + widthOf(narrow, CALC_B, size) / 2, rise[1] - px(narrow, NUMBER_ROW_PX)],
    calcT: [g.x, floor - px(narrow, NUMBER_ROW_PX + LINE_EM * size + GAP_PX / 2)],
    calcQ,
    secant: [x, floor + px(narrow, GAP_PX) + lineH + px(narrow, BLOCK_GAP_PX) + px(narrow, LINE_EM * main) / 2],
  };
};

const deltaPose = (narrow: boolean): PoseMap => {
  const f = narrow ? DELTA_NARROW : DELTA_WIDE;
  const [main, size] = [sizeFor(narrow).main, CALC_PX];
  const g = plotOf(narrow, f.zoom, WINDOW_GAP, deltaEdge(narrow));
  const mini = miniOf(narrow, g);
  const legs: Pt = [g.x, g.y - g.h / 2 - px(narrow, NUMBER_ROW_PX)];
  const rise = zoomPoint(g, SECOND_STAGE, (brakeWay(FIRST) + brakeWay(SECOND_STAGE)) / 2);
  const { calcS, calcT, secant, calcQ } = calcSpots(narrow, f, g, rise);
  return {
    zoom: { ...g, fn: 0, curve: 1, from: FIRST, to: SECOND_STAGE, pair: 1, secant: 1, tri: 1, ext: 0, trailAt: SECOND_STAGE },
    pathGraph: miniPose(mini),
    bDt: tex(narrow, legs, DT_PART, size, HIDDEN),
    bDs: tex(narrow, rightOf(narrow, rise, DS_PART, size), DS_PART, size, HIDDEN),
    bCalcA: tex(narrow, calcS, CALC_B, size, HIDDEN),
    bCalcB: tex(narrow, calcT, CALC_DELTA_T, size, HIDDEN),
    bSecant: tex(narrow, secant, SECANT, main, HIDDEN),
    bCalcC: tex(narrow, calcQ, CALC_DELTA_Q, size, HIDDEN),
  };
};

const DELTA_CUES: Cue<Items>[] = [
  fadeIn("bDt", START),
  fadeIn("bCalcB", 1),
  fadeIn("bDs", 1.8),
  fadeIn("bCalcA", 2.5),
  fadeIn("bSecant", 3.5),
  fadeIn("bCalcC", 4),
];

// where the readouts of the step zero stand beside the merged point at the corner of the plot, in pixels: the left edge of each, and the room of a number after it
const DS_LEFT_PX = 12;
const READ_NUMBER_PX = 34;
const READ_CLEAR_PX = 15;
const READ_ROW_PX = 36;
// the curve at its start climbs this many times as steeply as the line across the whole plot: the speed at the moment 2 over the change of way to the moment 3
const TANGENT = brakeSpeed(FIRST) / (brakeWay(SECOND_STAGE) - brakeWay(FIRST));
const RECORD_AT = 0.72;
const RECORD_LIFT_PX = 12;

const zeroPose = (narrow: boolean): PoseMap => {
  const f = narrow ? ZERO_NARROW : DELTA_WIDE;
  const size = CALC_PX;
  const big = narrow ? ZERO_PX.narrow : ZERO_PX.wide;
  const g = plotOf(narrow, f.zoom, WINDOW_GAP, deltaEdge(narrow));
  const mini = miniOf(narrow, g);
  const unit = fieldOf(narrow).unit;
  const [cx, cy] = [g.x - g.w / 2, g.y - g.h / 2];
  // the curve climbs from the merged point at this many pixels for each pixel across: the readout of the length stands over it, the readout of the time under it
  const slope = g.h / g.w;
  const dsWidth = widthOf(narrow, DS_EQ, size) * unit + BESIDE_PX + READ_NUMBER_PX;
  // both readouts stand in the part of the plot above the curve, at its left, under the small graph: the legs and the axes never reach it, so nothing of the motion passes through a number
  const dtY = TANGENT * slope * (DS_LEFT_PX + dsWidth) + READ_CLEAR_PX;
  const dsAt: Pt = [cx + px(narrow, DS_LEFT_PX) + widthOf(narrow, DS_EQ, size) / 2, cy + px(narrow, dtY + READ_ROW_PX)];
  const dtAt: Pt = [cx + px(narrow, DS_LEFT_PX) + widthOf(narrow, DT_EQ, size) / 2, cy + px(narrow, dtY)];
  const beside = (from: Pt, parts: readonly Part[]): number => from[0] + widthOf(narrow, parts, size) / 2 + px(narrow, BESIDE_PX);
  // wide: the record stands in the free part of the plot under the curve; narrow: under the zoom
  const record: Pt = f.rows ? mid(narrow, f.rows) : [cx + RECORD_AT * g.w, cy + px(narrow, RECORD_LIFT_PX + (LINE_EM * big) / 2)];
  return {
    zoom: { ...g, fn: 0, curve: 1, from: FIRST, to: SECOND_STAGE, pair: 1, secant: 1, tri: 1, ext: 0, trail: 1, trailAt: SECOND_STAGE },
    // the small graph does not fit above the readouts on the narrow stage, so it is left out there
    pathGraph: { ...miniPose(mini), ...(narrow ? HIDDEN : {}) },
    bDt: tex(narrow, dtAt, DT_EQ, size, HIDDEN),
    bDs: tex(narrow, dsAt, DS_EQ, size, HIDDEN),
    bDtNum: { x: beside(dtAt, DT_EQ), y: dtAt[1], value: SECOND_STAGE - FIRST, alpha: 0 },
    bDsNum: { x: beside(dsAt, DS_EQ), y: dsAt[1], value: brakeWay(SECOND_STAGE) - brakeWay(FIRST), alpha: 0 },
    bZero: tex(narrow, record, ZERO, big, HIDDEN),
  };
};

const ZERO_CUES: Cue<Items>[] = [grow("zoom", "to", FIRST, START, 3), ...["bDt", "bDs", "bDtNum", "bDsNum"].map((item) => fadeIn(item, 3.4)), fadeIn("bZero", 3.5)];

// ---------- shorter, before

/** the zoom of a step that leaves it out on a width: hidden, and inside the field with the room of its numbers, so it is never judged as leaving the stage */
const unseenZoom = (narrow: boolean, window: Record<string, number>): Pose1 => ({
  ...plotOf(narrow, [10, 90, 3, 30], window, { ...graphEdge(narrow, 0.6, { names: false }), l: graphEdge(narrow).l + WIDE_NUMBERS_PX }),
  fn: 0,
  curve: 1,
  alpha: 0,
});

const afterVals =(pose: Record<string, number>, slim = 0): Values => ({ ...pose, slim });

type ShortF = { zoom: Frame | null; table: Frame; calc: Frame };
const SHORT_WIDE: ShortF = { zoom: [3, 29, 5, 95], table: [32, 97, 3, 66], calc: [32, 97, 68, 88] };
const SHORT_NARROW: ShortF = { zoom: null, table: [3, 97, 3, 68], calc: [3, 97, 70, 98] };

const shorterPose = (narrow: boolean): PoseMap => {
  const f = narrow ? SHORT_NARROW : SHORT_WIDE;
  const size = CALC_PX;
  const table = gapPlace(narrow, f.table, GAPS, headRoom(narrow, false));
  const c = frameArea(narrow, f.calc);
  const lift = px(narrow, CALC_PAIR_PX);
  const poses: PoseMap = {
    tabAfter: { ...table.pose, rows: 0, early: 0, lit: 0, litHead: 0, colLit: 0, slim: 0 },
    bCalcA: tex(narrow, [table.pose.x, c.y + lift], SHORT_A, size, HIDDEN),
    bCalcB: tex(narrow, [table.pose.x, c.y - lift], SHORT_B, size, HIDDEN),
  };
  if (f.zoom) {
    const z = plotOf(narrow, f.zoom, WINDOW_GAP, { ...graphEdge(narrow, 0.6, { names: false }), l: graphEdge(narrow).l + WIDE_NUMBERS_PX });
    poses.zoom = { ...z, fn: 0, curve: 1, from: FIRST, to: SECOND_STAGE, pair: 0, secant: 1, side: 1 };
    poses.bPoints = { x: z.x, y: z.y, w: z.w, h: z.h, to: SECOND_STAGE, trailAt: SECOND_STAGE, on: 1 };
  } else {
    poses.zoom = unseenZoom(narrow, WINDOW_GAP);
    poses.bPoints = { x: poses.zoom.x, y: poses.zoom.y, w: poses.zoom.w, h: poses.zoom.h, to: SECOND_STAGE, trailAt: SECOND_STAGE, on: 0, alpha: 0 };
  }
  return poses;
};

const SHORT_TABLE_CUES: Cue<Items>[] = [
  grow("tabAfter", "rows", 1, START, SHORT),
  grow("tabAfter", "rows", 2, 1.5, SHORT),
  grow("tabAfter", "rows", GAPS, 2.7, SHORT),
  grow("tabAfter", "lit", 1, START, SHORT),
  grow("tabAfter", "lit", 2, 1.5, SHORT),
  grow("tabAfter", "lit", GAPS, 2.7, SHORT),
  fadeIn("bCalcA", 4),
  fadeIn("bCalcB", 5.5),
];
const SHORT_ZOOM_CUES: Cue<Items>[] = ["zoom", "bPoints"].flatMap((item) => [grow(item, "to", FIRST + TENTH, 1.5, 1), grow(item, "to", FIRST + HUNDREDTH, 2.7, 1)]);

type BeforeF = { zoom: Frame | null; top: Frame; bottom: Frame; calc: Frame };
const BEFORE_WIDE: BeforeF = { zoom: [3, 32, 5, 95], top: [35, 97, 3, 46], bottom: [35, 97, 48, 91], calc: [35, 97, 92, 98] };
const BEFORE_NARROW: BeforeF = { zoom: null, top: [3, 97, 2, 43], bottom: [3, 97, 45, 86], calc: [3, 97, 88, 98] };

const beforePose = (narrow: boolean): PoseMap => {
  const f = narrow ? BEFORE_NARROW : BEFORE_WIDE;
  const [cols, slim] = narrow ? [SLIM_COLS, 1] : [GAPS, 0];
  const room = headRoom(narrow, true);
  const top = gapPlace(narrow, f.top, cols, room);
  const bottom = gapPlace(narrow, f.bottom, cols, room);
  const calc = mid(narrow, f.calc);
  const poses: PoseMap = {
    tabAfter: { ...top.pose, rows: GAPS, early: 0, lit: 0, litHead: 0, colLit: 0, slim },
    tabBefore: { ...bottom.pose, rows: 0, early: 0, lit: 0, litHead: 0, colLit: 0, slim },
    // the calculation stands under the lower table, in line with its column of changes
    bCalcA: tex(narrow, [bottom.pose.x, calc[1]], CALC_A, CALC_PX, HIDDEN),
  };
  if (f.zoom) {
    const z = plotOf(narrow, f.zoom, WINDOW_AROUND, graphEdge(narrow, 0.6, { names: false }));
    poses.zoom = { ...z, fn: 0, curve: 1, from: FIRST, to: FIRST, pair: 1, split: 1, splitAt: FIRST, side: 1 };
  } else poses.zoom = unseenZoom(narrow, WINDOW_AROUND);
  return poses;
};

const BEFORE_CUES: Cue<Items>[] = [
  grow("tabBefore", "rows", 1, START, SHORT),
  grow("tabBefore", "rows", 2, 1.2, SHORT),
  grow("tabBefore", "rows", GAPS, 2.1, SHORT),
  fadeIn("bCalcA", 4),
];
const BEFORE_NARROW_CUES: Cue<Items>[] = BEFORE_CUES.filter((cue) => cue.item !== "zoom");

// ---------- squeeze

type SqueezeF = { left: Frame; right: Frame; line: Frame; slim: number };
const SQUEEZE_WIDE: SqueezeF = { left: [3, 49, 3, 44], right: [51, 97, 3, 44], line: [3, 97, 50, 95], slim: 0 };
const SQUEEZE_NARROW: SqueezeF = { left: [1, 50, 3, 44], right: [50, 99, 3, 44], line: [4, 96, 50, 96], slim: 1 };
const LINE_EDGE_PX = 16;

/** the tables and the axis of the step squeeze on a width, whose places the slider does not change; the side labels stand over the tables on the wide stage only, two of them do not fit side by side on the narrow one */
const squeezeKit = (narrow: boolean) => {
  const f = narrow ? SQUEEZE_NARROW : SQUEEZE_WIDE;
  const cols = narrow ? SLIM_COLS : GAPS;
  const room = headRoom(narrow, !narrow);
  const left = gapPlace(narrow, f.left, cols, room);
  const right = gapPlace(narrow, f.right, cols, room);
  const a = frameArea(narrow, f.line);
  return { f, left, right, line: { x: a.x, y: a.y, k: 1, w: a.w - 2 * px(narrow, LINE_EDGE_PX) } };
};

const squeezePose = (narrow: boolean, eps: number): PoseMap => {
  const { line } = squeezeKit(narrow);
  return {
    numLine: { ...line, lo: NEAR - eps, hi: NEAR + eps, tick: 0, early: 0, after: GAPS, before: GAPS, hole: 1, band: eps, every: 0, dim: 0, level: 0, centre: 0, noCentre: 0, noTags: 0 },
  };
};

const squeezeFixed = (narrow: boolean): PoseMap => {
  const { f, left, right } = squeezeKit(narrow);
  return {
    tabAfter: { ...left.pose, rows: GAPS, early: 0, lit: 0, litHead: 0, colLit: 0, slim: f.slim },
    tabBefore: { ...right.pose, rows: GAPS, early: 0, lit: 0, litHead: 0, colLit: 0, slim: f.slim },
    numLine: {},
  };
};

// ---------- limit

type LimitF = { f: Frame; table: Frame; line: Frame; slim: number };
const LIMIT_WIDE: LimitF = { f: [3, 46, 3, 28], table: [3, 46, 33, 97], line: [49, 97, 40, 92], slim: 0 };
const LIMIT_NARROW: LimitF = { f: [10, 90, 3, 24], table: [3, 97, 27, 66], line: [4, 96, 70, 96], slim: 1 };
// the half sizes in pixels of the parts of the record a tie leaves from, and of the ring it ends at
const SUB_HALF = { w: 24, h: 9 };
const FRACTION_HALF = { w: 12, h: 22 };
const RESULT_HALF = { w: 28, h: 12 };
const RING_HALF = { w: 10, h: 10 };

const limitPose = (narrow: boolean): PoseMap => {
  const f = narrow ? LIMIT_NARROW : LIMIT_WIDE;
  const size = sizeFor(narrow).main;
  const cols = narrow ? SLIM_COLS : GAPS;
  const room = headRoom(narrow, false);
  const table = gapPlace(narrow, f.table, cols, room);
  const tv = afterVals(table.pose, f.slim);
  const a = frameArea(narrow, f.line);
  const line = { x: a.x, y: a.y, k: 1, w: a.w - 2 * px(narrow, LINE_EDGE_PX) };
  const nv: Values = { ...line, lo: NEAR - SECOND_STAGE, hi: NEAR + SECOND_STAGE, tick: 0, early: 0, band: SECOND_STAGE };
  const centre = mid(narrow, f.f);
  const w = px(narrow, LIM_EM * size);
  const h = px(narrow, LINE_EM * size * TALL);
  const sub: Pt = [centre[0] + w * LIM_SUB, centre[1] - h * LIM_BELOW];
  const fraction: Pt = [centre[0] + w * LIM_FRACTION, centre[1]];
  const result: Pt = [centre[0] + w * LIM_RESULT, centre[1]];
  const poses: PoseMap = {
    limF: liveTex({ x: centre[0], y: centre[1], w, h, scale: size / sizeFor(narrow).main }, limitTex),
    tabAfter: { ...table.pose, rows: GAPS, early: 0, lit: 0, litHead: 0, colLit: 1, slim: f.slim },
    numLine: { ...line, lo: nv.lo, hi: nv.hi, tick: 0, early: 0, after: GAPS, before: GAPS, hole: 1, band: SECOND_STAGE, every: 0, dim: 0, level: 0, centre: 0, noCentre: 0, noTags: 0, side: 1 },
    ...said("bLimName", [centre[0] - w / 2 - px(narrow, LIM_NAME_PX), centre[1]]),
  };
  if (narrow) return poses;
  // a tie leaves the part of the record, stops short of its text, and ends over the head labels of its column (or at the ring); it is drawn only when it is short
  const keep = (from: Pt, to: Pt): number => (Math.hypot(from[0] - to[0], from[1] - to[1]) * FIELD.wide.unit <= FIELD.wide.w * FIELD.wide.unit * TIE_SHARE ? 1 : 0);
  const over = (col: number): Pt => [table.colX(col), afterCell(tv, 0, col)[1] + table.pose.rowGap / 2 + px(narrow, room + NAME_GAP_PX)];
  const tie = (part: Pt, half: { w: number; h: number }, target: Pt, end: Pt, anchor: Pt): Pose1 => {
    const start = tieStop(narrow, part, target, half);
    return { ...link(start, centre, end, anchor), draw: keep(start, end) };
  };
  const ring = lineCell(nv, NEAR);
  poses.bTieLimT = tie(sub, SUB_HALF, over(0), over(0), at(table.pose));
  poses.bTieLimR = tie(fraction, FRACTION_HALF, over(2), over(2), at(table.pose));
  poses.bTieLimN = tie(result, RESULT_HALF, ring, tieStop(narrow, ring, result, RING_HALF), at(line));
  return poses;
};

// ---------- the acts, the links and the steps

export const ACTS_TWO: Record<string, Act<Items>> = {
  eps: {
    start: SECOND_STAGE,
    pose: (value) => posed(squeezePose(false, value)),
    narrow: (value) => posed(squeezePose(true, value)),
  },
};

export const LINKS_TWO: Link<Items>[] = [
  { item: "bDtNum", prop: "value", of: (read) => read.value("zoom", "to") - FIRST },
  { item: "bDsNum", prop: "value", of: (read) => brakeWay(read.value("zoom", "to")) - brakeWay(FIRST) },
];

type Names = Record<string, string[]>;
type Rest = { cues?: Cue<Items>[]; narrowCues?: Cue<Items>[]; acts?: string[]; layout: Step<Items>["layout"]; hero: string[]; names?: (narrow: boolean) => Names };

/** the items whose names (axis names, head and side labels) the step shows: each starts at 0 in the pose and comes in with the labels of the step */
const withNames = (map: PoseMap, names: Names): [PoseMap, Cue<Items>[]] => {
  const out: PoseMap = { ...map };
  const cues: Cue<Items>[] = [];
  for (const [item, props] of Object.entries(names)) {
    if (!(item in map)) continue;
    out[item] = { ...map[item], ...Object.fromEntries(props.map((prop) => [prop, 0])) };
    props.forEach((prop) => cues.push(grow(item, prop, 1, LABEL_AT, SHORT)));
  }
  return [out, cues];
};

/** a step from its two poses; a label comes in with the cues of its width, and a label a pose leaves out stays hidden there */
const stepOf = (id: string, build: (narrow: boolean) => PoseMap, rest: Rest): Step<Items> => {
  const { names, ...base } = rest;
  const [wide, wideNames] = withNames(build(false), names?.(false) ?? {});
  const [narrow, narrowNames] = withNames(build(true), names?.(true) ?? {});
  return { id, pose: posed(wide), narrow: posed(narrow), ...base, cues: [...(rest.cues ?? []), ...wideNames, ...labelCues(wide)], narrowCues: [...(rest.narrowCues ?? rest.cues ?? []), ...narrowNames, ...labelCues(narrow)] };
};

const GRAPH_NAMES: Names = { pathGraph: ["nameV", "nameT"] };
const ZOOM_NAMES: Names = { zoom: ["nameV", "nameT"] };
const TABLE_NAMES = ["nameHeads", "nameSide"];

export const STEPS_TWO: Step<Items>[] = [
  stepOf("brake", brakePose, { cues: BRAKE_CUES, narrowCues: BRAKE_NARROW_CUES, layout: "pair", hero: ["pathGraph", "bTable"], names: () => ({ ...GRAPH_NAMES, bTable: ["nameHeads"] }) }),
  stepOf("ask", askPose, { cues: ASK_CUES, layout: "pair", hero: ["pathGraph", "speedo"], names: () => GRAPH_NAMES }),
  stepOf("delta", deltaPose, { cues: DELTA_CUES, layout: "solo", hero: ["zoom"], names: () => ZOOM_NAMES }),
  stepOf("zero", zeroPose, { cues: ZERO_CUES, layout: "solo", hero: ["zoom"], names: () => ZOOM_NAMES }),
  stepOf("shorter", shorterPose, { cues: [...SHORT_TABLE_CUES, ...SHORT_ZOOM_CUES], narrowCues: SHORT_TABLE_CUES, layout: "pair", hero: ["tabAfter"], names: () => ({ tabAfter: ["nameHeads"] }) }),
  stepOf("before", beforePose, { cues: BEFORE_CUES, narrowCues: BEFORE_NARROW_CUES, layout: "pair", hero: ["tabAfter", "tabBefore"], names: () => ({ tabAfter: TABLE_NAMES, tabBefore: TABLE_NAMES }) }),
  stepOf("squeeze", squeezeFixed, { acts: ["eps"], layout: "pair", hero: ["numLine"], names: (narrow) => ({ tabAfter: narrow ? ["nameHeads"] : TABLE_NAMES, tabBefore: narrow ? ["nameHeads"] : TABLE_NAMES }) }),
  stepOf("limit", limitPose, { layout: "source", hero: ["limF", "tabAfter", "numLine"], names: () => ({ tabAfter: ["nameHeads"] }) }),
];
