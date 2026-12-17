import { FAR, FOURWAY, H, MIDWAY, SPIRAL, START, along, slope, squareIn, windowOf } from "@/scenes/chaos/solversKit";
import type { Plane } from "@/scenes/chaos/solversKit";
import { arrowIn, axesIn, figureIn, keyHeight, keyIn, lineIn, loopIn, plotOf, rowHeight, rowPx, splitOf, traceIn } from "@/scenes/chaos/solversPlane";
import type { Entry } from "@/scenes/chaos/solversPlane";
import { placeIn } from "@/scenes/chaos/solversParts";
import { unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { barOf } from "@/scenes/stage/items";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { AIMS, FIRST, METHODS, factorOf, orderOf, readsOf, rowOf, totalReads } from "@/systems/solvers";

/**
 * steps 7 to 13 of the page on the numerical solution (midpoint, four, halve, order, cost, tiny, next): the two better methods looked at closely, the table of
 * the errors that halving the step cuts, the order of a method, what the methods cost, and the plane that gets a third axis
 */

// the methods in the order of the rows of a table, with the id of the name each carries and its colour: Euler, the midpoint method, Runge-Kutta
const NAMES = ["euler.name", "mid.name", "rk.name"];
const TONES: Tone[] = ["two", "sky", "one"];

// the paths of the close views: how long a direction is drawn, in pieces, and the seconds the steps take to draw what they add
const SCOUT_PIECES = 0.35;
const FIRST_AT = 0.6;
const SECOND_AT = 1.4;
const THIRD_AT = 2.2;
const TRACE_AT = 3.2;
const TRACE_SECONDS = 2;
// the window of the close view: round the first piece of a path
const CLOSE_CENTRE: Point = [0.97, -0.2];
const CLOSE_REACH = 0.3;
const CLOSE = windowOf("close", CLOSE_CENTRE, CLOSE_REACH);
// the weights of the lines of a path, of a piece walked, and of the path of the midpoint method, which is drawn thicker so a path on it shows as its border
const PATH = 2;
const PIECE = 3;
const MID_PATH = 4;
const SCOUT_WEIGHT = 1;
// on a phone the plane and the close view stand side by side over the key: the share of the width of the field the plane's area takes
const PLANE_WIDTH_SHARE = 0.54;
// the name of the close view stands this many pixels from its frame, in a row of its own: under it on a wide stage, over it on a phone
const INSET_NAME_PX = 16;

const EULER = { key: "euler", pts: SPIRAL };
const MID = { key: "mid", pts: MIDWAY };
const RK = { key: "rk", pts: FOURWAY };
const TURN_PIECES = SPIRAL.length - 1;

const LOOP_ENTRY: Entry = { id: "true.loop", tone: "ink" };
const EULER_ENTRY: Entry = { id: "euler.name", tone: "two", weight: PATH };
const MID_ENTRY: Entry = { id: "mid.name", tone: "sky", weight: MID_PATH };
const RK_ENTRY: Entry = { id: "rk.name", tone: "one", weight: PATH };

/**
 * the places of a step with a plane, a close view of it and a key: on a wide stage the plane stands at the left and the close view over the key at the right;
 * on a phone the plane and the close view stand side by side and the key under them
 */
function viewsOf(s: Sheet, entries: Entry[]): { box: Box; inset: Box; key: Box } {
  const { plane: area, panel } = splitOf(s);
  const row = rowHeight(s);
  if (!s.narrow) {
    const key = keyHeight(s, panel.x1 - panel.x0, entries);
    return { box: plotOf(s, area), inset: squareIn({ ...panel, y0: panel.y0 + key + row }), key: { ...panel, y1: panel.y0 + key } };
  }
  const cut = area.x0 + PLANE_WIDTH_SHARE * (area.x1 - area.x0);
  const box = plotOf(s, { ...area, x1: cut });
  // the close view is a square as wide as the room beside the plane gives, never narrower than the plane's box is tall
  return { box, inset: squareIn({ x0: cut, x1: area.x1, y0: area.y0, y1: area.y1 - row }), key: panel };
}

// the close view of the first piece: its frame and name, the loop, and Euler's piece that ends outside it
function closeBase(s: Sheet, box: Box): void {
  s.frame(box.x0, box.y0, box.x1, box.y1, { tone: "muted" });
  s.label("inset.name", (box.x0 + box.x1) / 2, s.narrow ? box.y1 + unitsOf(true, INSET_NAME_PX) : box.y0 - unitsOf(false, INSET_NAME_PX), { tone: "muted", align: "center" });
  loopIn(s, box, CLOSE);
  lineIn(s, box, CLOSE, START, SPIRAL[1], { tone: "two", weight: PATH, side: 1 });
}

// --- step 7, midpoint ---

const MID_AT = along(START, slope(START), H / 2);
const MID_AHEAD = slope(MID_AT);
const MID_END = along(START, MID_AHEAD, H);
const MID_ENTRIES: Entry[] = [LOOP_ENTRY, EULER_ENTRY, MID_ENTRY, { id: "mid.scout", tone: "sky", dot: true }];

function midpoint(s: Sheet): string[] {
  const { box, inset, key } = viewsOf(s, MID_ENTRIES);
  const [axes] = [axesIn(s, box, FAR), loopIn(s, box, FAR)];
  traceIn(s, box, FAR, EULER, { tone: "two", weight: PATH }, TURN_PIECES, { side: 1 });
  const path = traceIn(s, box, FAR, MID, { tone: "sky", weight: MID_PATH }, 0);
  s.cue(path, "n", TURN_PIECES, TRACE_AT, TRACE_SECONDS);
  closeBase(s, inset);
  const scout = lineIn(s, inset, CLOSE, START, MID_AT, { tone: "sky", weight: SCOUT_WEIGHT, at: FIRST_AT });
  const at = placeIn(inset, CLOSE.spec, MID_AT);
  s.dot(at[0], at[1], { tone: "sky", trail: 0, at: FIRST_AT });
  arrowIn(s, inset, CLOSE, MID_AT, MID_AHEAD, SCOUT_PIECES * H, { tone: "sky", at: SECOND_AT });
  lineIn(s, inset, CLOSE, START, MID_END, { tone: "sky", weight: PIECE, at: THIRD_AT });
  keyIn(s, key, MID_ENTRIES);
  return [axes, path, scout];
}

// --- step 8, four ---

const K1 = slope(START);
const Q2 = along(START, K1, H / 2);
const K2 = slope(Q2);
const Q3 = along(START, K2, H / 2);
const K3 = slope(Q3);
const Q4 = along(START, K3, H);
const K4 = slope(Q4);
const PROBES: [Point, Point][] = [[START, K1], [Q2, K2], [Q3, K3], [Q4, K4]];
const MEAN: Point = [(K1[0] + 2 * K2[0] + 2 * K3[0] + K4[0]) / 6, (K1[1] + 2 * K2[1] + 2 * K3[1] + K4[1]) / 6];
const FOUR_END = along(START, MEAN, H);
const PROBE_AT = [FIRST_AT, FIRST_AT + 0.4, FIRST_AT + 0.8, FIRST_AT + 1.2];
const MEAN_AT = PROBE_AT[PROBE_AT.length - 1] + 0.6;
const FOUR_ENTRIES: Entry[] = [LOOP_ENTRY, RK_ENTRY, { id: "rk.reads", tone: "one", weight: PIECE }];

function four(s: Sheet): string[] {
  const { box, inset, key } = viewsOf(s, FOUR_ENTRIES);
  const [axes] = [axesIn(s, box, FAR), loopIn(s, box, FAR)];
  const path = traceIn(s, box, FAR, RK, { tone: "one", weight: PATH }, 0);
  s.cue(path, "n", TURN_PIECES, TRACE_AT, TRACE_SECONDS);
  closeBase(s, inset);
  PROBES.forEach(([from, dir], i) => {
    const at = placeIn(inset, CLOSE.spec, from);
    s.tag(s.dot(at[0], at[1], { tone: "one", trail: 0, at: PROBE_AT[i] }), String(i + 1), { tone: "ink", at: PROBE_AT[i] });
    arrowIn(s, inset, CLOSE, from, dir, SCOUT_PIECES * H, { tone: "one", at: PROBE_AT[i] });
  });
  const walk = lineIn(s, inset, CLOSE, START, FOUR_END, { tone: "one", weight: PIECE, at: MEAN_AT });
  keyIn(s, key, FOUR_ENTRIES);
  return [axes, path, walk];
}

// --- the tables of the steps halve and order ---

// the places of a table: from the top of the field in pixels, a line of heads is a label's row apart; a block, the name of a method with its numbers (and under it
// more numbers), is this far from the next; the columns stand at these shares of the width of the field
const TOP_PX = 22;
const UNDER_PX = { wide: 30, narrow: 26 };
// the space a number needs under the line above it and over the line below it, in pixels: a number's plate, and the clear space between plates
const BELOW_NUMBER_PX = { wide: 30, narrow: 24 };
// the height of a line of a table in pixels: the rows of a table stand close, a line of text and the clear space the plates of two lines keep apart
const TABLE_ROW_PX = { wide: 54, narrow: 34 };
const NAME_X = 0.02;
// on a wide stage the columns stand near the names, so a row reads as one line; on a phone they take the room the names leave
const COLUMNS_AT = { wide: [0.4, 0.58, 0.76], narrow: [0.58, 0.76, 0.94] };
const BETWEEN_AT = { wide: [0.49, 0.67], narrow: [0.67, 0.85] };
export const HALVE_STEPS = COLUMNS_AT.wide.length - 1;
const ERROR_DIGITS = 0;
const FACTOR_SIGN = "÷";

type Table = { x: (share: number) => number; head: (line: number) => number; name: (row: number) => number; under: (row: number) => number };

/** the places of a table in the field of a step: `heads` lines of heads, then a block for each method; `under` is whether its numbers have a line of their own under the name */
function tableOf(s: Sheet, o: { heads: number; under: boolean }): Table {
  const [f, n] = [s.lay.full, s.narrow];
  const px = (v: number): number => unitsOf(n, v);
  const [label, under] = [n ? TABLE_ROW_PX.narrow : TABLE_ROW_PX.wide, n ? UNDER_PX.narrow : UNDER_PX.wide];
  const block = o.under ? Math.max(label, under + (n ? BELOW_NUMBER_PX.narrow : BELOW_NUMBER_PX.wide)) : label;
  const first = TOP_PX + o.heads * label;
  return {
    x: (share) => f.x0 + share * (f.x1 - f.x0),
    head: (line) => f.y1 - px(TOP_PX + line * label),
    name: (row) => f.y1 - px(first + row * block),
    under: (row) => f.y1 - px(first + row * block + under),
  };
}

const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUPERSCRIPT_MINUS = "⁻";
/** an error as a number times a power of ten, such as 8·10⁻²: the first digit of the error and the power of ten it stands at */
export const errorText = (v: number): string => {
  const [digit, power] = v.toExponential(ERROR_DIGITS).split("e");
  const exponent = Number(power);
  const written = String(Math.abs(exponent)).replace(/\d/g, (d) => SUPERSCRIPT[Number(d)]);
  return `${digit}·10${exponent < 0 ? SUPERSCRIPT_MINUS : ""}${written}`;
};
const factorText = (v: number): string => `${FACTOR_SIGN}${Math.round(v)}`;
const countText = (v: number): string => String(Math.round(v));

// --- step 9, halve ---

/** the button of the step halve: the most times the step can be halved, one column and one factor more each time */
export const HALVE_MOST = HALVE_STEPS;

function halve(s: Sheet): string[] {
  const t = tableOf(s, { heads: 2, under: s.narrow });
  const [COLUMNS, BETWEEN] = s.narrow ? [COLUMNS_AT.narrow, BETWEEN_AT.narrow] : [COLUMNS_AT.wide, BETWEEN_AT.wide];
  s.label("steps.name", t.x(NAME_X), t.head(0), { tone: "muted" });
  s.label("error.name", t.x(NAME_X), t.head(1), { tone: "muted" });
  // the column of the first step length is there at the start; each press of the button brings in the next column and the factor between it and the one before
  const columns = COLUMNS.map((x, j) => figureIn(s, "count", countText, [t.x(x), t.head(0)], FIRST * 2 ** j, { tone: "muted", off: true }));
  const cells: string[] = [];
  const factors: string[] = [];
  METHODS.forEach((how, r) => {
    s.label(NAMES[r], t.x(NAME_X), t.name(r), { tone: TONES[r] });
    COLUMNS.forEach((x, j) => cells.push(figureIn(s, "error", errorText, [t.x(x), t.name(r)], rowOf(how, FIRST * 2 ** j).error, { tone: "ink", off: true })));
    // a factor stands between the two columns it joins: on a line of its own under them on a phone, where they stand too near
    BETWEEN.forEach((x, j) => factors.push(figureIn(s, "factor", factorText, [t.x(x), s.narrow ? t.under(r) : t.name(r)], factorOf(how, j), { tone: TONES[r], off: true })));
  });
  s.act("halve", (value) => {
    const shown = (j: number): number => (value >= j ? 1 : 0);
    return {
      ...Object.fromEntries(columns.map((name, j) => [name, { alpha: shown(j) }])),
      ...Object.fromEntries(cells.map((name, i) => [name, { alpha: shown(i % COLUMNS.length) }])),
      ...Object.fromEntries(factors.map((name, i) => [name, { alpha: shown((i % BETWEEN.length) + 1) }])),
    };
  });
  return [...cells, ...factors];
}

// --- step 10, order ---

// the calculation of each method: 2 multiplied by itself as many times as its order says
const CALC = ["2", "2 × 2", "2 × 2 × 2 × 2"];
// a method is one row: its name, its calculation, the factor it gives and its order; where the calculation, the factor and the order stand as shares of the width
const ORDER_AT = { wide: { calc: 0.5, factor: 0.7, order: 0.93, name: NAME_X }, narrow: { calc: 0.8, factor: 0.87, order: 0.94, name: 0 } };
const ORDER_END = 0.98;

function order(s: Sheet): string[] {
  const t = tableOf(s, { heads: 1, under: false });
  const at = ORDER_AT[s.narrow ? "narrow" : "wide"];
  s.label("order.name", t.x(ORDER_END), t.head(0), { tone: "muted", align: "right" });
  const shown: string[] = [];
  METHODS.forEach((how, r) => {
    s.label(NAMES[r], t.x(at.name), t.name(r), { tone: TONES[r] });
    // the calculation, the factor and the order are set as labels: a phone has no room in a row for four texts in the size of a number
    s.lit(t.x(at.calc), t.name(r), CALC[r], { tone: "ink", align: "right" });
    // a phone has room for the name, the calculation and the order in a row, and the calculation already gives the factor, so the factor is left out there
    shown.push(s.lit(t.x(at.factor), t.name(r), factorText(factorOf(how, 0)), { tone: TONES[r], align: "center", hide: true }));
    shown.push(s.lit(t.x(at.order), t.name(r), countText(orderOf(how)), { tone: "ink", align: "center" }));
  });
  return shown;
}

// --- step 11, cost ---

/** the accuracy the step cost starts at: an index of the accuracies a reader can ask for */
export const AIM_START = 2;
const LEAST_BAR = 0.8;
const READS = METHODS.map(readsOf);
// the room over the bars (two lines of heads and the number of the tallest bar) and under them (a name and a number), in pixels, and the lift of a number over its bar
const ABOVE_PX = { wide: 138, narrow: 120 };
const BELOW_PX = 90;
const NUMBER_LIFT_PX = 26;
const NAME_DROP_PX = 30;
const PART_DROP_PX = 68;
const BAR_X = [0.28, 0.72];
const BAR_WIDE = 0.22;
const AIM_DIGITS = 4;
// where the number of the accuracy stands beside its name, in pixels from the left edge
const AIM_AT_PX = 170;

type BarsAt = { base: number; full: number; lift: number; x: number[]; width: number };

/** where the bars of the cost stand in the field of a step: the base line, the height of the tallest bar, and the lift of a number over its bar */
function barsOf(s: Sheet): BarsAt {
  const [f, n] = [s.lay.full, s.narrow];
  const base = f.y0 + unitsOf(n, BELOW_PX);
  const full = f.y1 - base - unitsOf(n, n ? ABOVE_PX.narrow : ABOVE_PX.wide);
  return { base, full, lift: unitsOf(n, NUMBER_LIFT_PX), x: BAR_X.map((share) => f.x0 + share * (f.x1 - f.x0)), width: BAR_WIDE * (f.x1 - f.x0) };
}

/** the readings of the derivative a method needs for an accuracy: euler is the tallest bar, runge-kutta the share of it its readings are */
const readsFor = (aim: number): number[] => [totalReads("euler", aim), totalReads("rk4", aim)];

function cost(s: Sheet): string[] {
  const [f, b] = [s.lay.full, barsOf(s)];
  const px = (v: number): number => unitsOf(s.narrow, v);
  s.label("work.name", f.x0, f.y1 - px(TOP_PX), { tone: "muted" });
  s.label("aim.slider", f.x0, f.y1 - px(TOP_PX + rowPx(s)), { tone: "muted" });
  const aim = s.num(f.x0 + px(AIM_AT_PX), f.y1 - px(TOP_PX + rowPx(s)), AIMS[AIM_START], { tone: "ink", align: "left", digits: AIM_DIGITS, solo: true });
  s.seg(f.x0, b.base, f.x1, b.base, { tone: "muted" });
  const [euler, rk] = readsFor(AIMS[AIM_START]);
  const bars = [0, 1].map((i) => s.own(`bar_${i}`, barOf(ROLE_TONES[TONES[2 * i]], LEAST_BAR), { x: b.x[i], base: b.base, height: i === 0 ? b.full : (b.full * rk) / euler, width: b.width }, { solo: true }));
  ["euler.name", "rk.name"].forEach((id, i) => s.label(id, b.x[i], b.base - px(NAME_DROP_PX), { tone: "ink", align: "center" }));
  const most = s.num(b.x[0], f.y1, euler, { tone: "ink", digits: 0, off: true, solo: true });
  const totals = [0, 1].map((i) => s.num(b.x[i], b.base + (i === 0 ? b.full : (b.full * rk) / euler) + b.lift, i === 0 ? euler : rk, { tone: "ink", digits: 0, solo: true }));
  const parts = [0, 1].map((i) => s.num(b.x[i], b.base - px(PART_DROP_PX), (i === 0 ? euler : rk) / READS[2 * i], { tone: "muted", digits: 0, unit: `× ${READS[2 * i]}`, solo: true }));
  totals.forEach((name, i) => s.link(name, "value", (read: Read<Items>) => (read.value(most, "value") * read.value(bars[i], "height")) / read.value(bars[0], "height")));
  parts.forEach((name, i) => s.link(name, "value", (read: Read<Items>) => read.value(totals[i], "value") / READS[2 * i]));
  s.act("aim", (index) => {
    const wanted = AIMS[Math.min(AIMS.length - 1, Math.max(0, Math.round(index)))];
    const [e, r] = readsFor(wanted);
    const high = (b.full * r) / e;
    return {
      [aim]: { value: wanted },
      [most]: { value: e, alpha: 0 },
      [bars[1]]: { height: high },
      [totals[0]]: { y: b.base + b.full + b.lift },
      [totals[1]]: { y: b.base + high + b.lift },
    };
  });
  return [...bars, ...totals];
}

// --- step 12, tiny ---

const BAND_PX = 16;
const BAND_LEAST = 1.5;
const BAND_X = { from: 0.04, full: 0.7 };
// from the top of the field in pixels: the name of the first band, the band under its name, and the name of the second band under the first band
const NAME_TO_BAND_PX = 40;
const BAND_PITCH_PX = 80;
const COUNT_GAP_PX = 14;
const RATIO_GAP_PX = 72;

function tiny(s: Sheet): string[] {
  const [f, n] = [s.lay.full, s.narrow];
  const px = (v: number): number => unitsOf(n, v);
  const [euler, rk] = readsFor(AIMS[AIM_START]);
  const head = rowPx(s);
  const names = [TOP_PX + 2 * head, TOP_PX + 2 * head + BAND_PITCH_PX];
  const x0 = f.x0 + BAND_X.from * (f.x1 - f.x0);
  const full = BAND_X.full * (f.x1 - f.x0);
  const lengths = [full, Math.max((full * rk) / euler, BAND_LEAST)];
  s.label("work.name", f.x0, f.y1 - px(TOP_PX), { tone: "muted" });
  s.label("aim.slider", f.x0, f.y1 - px(TOP_PX + head), { tone: "muted" });
  s.num(f.x0 + px(AIM_AT_PX), f.y1 - px(TOP_PX + head), AIMS[AIM_START], { tone: "ink", align: "left", digits: AIM_DIGITS });
  const bands = [0, 1].map((i) => s.seg(x0, f.y1 - px(names[i] + NAME_TO_BAND_PX), x0 + lengths[i], f.y1 - px(names[i] + NAME_TO_BAND_PX), { tone: TONES[2 * i], weight: BAND_PX }));
  ["euler.name", "rk.name"].forEach((id, i) => s.label(id, x0, f.y1 - px(names[i]), { tone: "ink" }));
  [euler, rk].forEach((value, i) => s.num(x0 + lengths[i] + px(COUNT_GAP_PX), f.y1 - px(names[i] + NAME_TO_BAND_PX), value, { tone: "ink", align: "left", digits: 0 }));
  figureIn(s, "factor", factorText, [x0 + lengths[1] + px(COUNT_GAP_PX + RATIO_GAP_PX), f.y1 - px(names[1] + NAME_TO_BAND_PX)], euler / rk, { tone: "ink", align: "left" });
  return bands;
}

// --- step 13, next ---

// the plane laid back: its height is this share of its width; the third axis stands up from its middle this share of the width of the plane tall; the room over its tip
// is for its name. the plane shows this half side of the state
const LAID = 0.35;
const THIRD_RISE = 0.52;
const TIP_ROOM = 0.14;
const NEXT_REACH = 1.5;
const THIRD_HEAD_PX = 11;
const THIRD_HEAD_SHARE = 0.6;
const AXIS_WEIGHT = 2;
// the path in space is the path on the plane lifted by the third quantity: at its start it stands this share of the width of the plane over the plane, which is more than
// the whole height of the loop laid back, so it passes over the loop and never crosses it, and at its end it is this much higher than at its start, so it does not close
const LIFT_FROM = 0.28;
const LIFT_OVER = 0.1;
// the height of the room over the laid plane the lifted path stands in, in half sides of the state
const LIFT_ROOM = 3.6;
const NEXT = windowOf("next", [0, 0], NEXT_REACH);
const NEXT_ENTRIES: Entry[] = [LOOP_ENTRY, RK_ENTRY];

function next(s: Sheet): string[] {
  const { plane: area, panel } = splitOf(s);
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  const w = Math.min(area.x1 - area.x0, (area.y1 - area.y0) / (LAID / 2 + THIRD_RISE + TIP_ROOM));
  const [down, up] = [(w * LAID) / 2, w * THIRD_RISE];
  const mid = cy - (up - down) / 2;
  const laid: Box = { x0: cx - w / 2, x1: cx + w / 2, y0: mid - down, y1: mid + down };
  s.frame(laid.x0, laid.y0, laid.x1, laid.y1, { tone: "muted" });
  const path = traceIn(s, laid, NEXT, RK, { tone: "one", weight: MID_PATH }, TURN_PIECES);
  const loop = loopIn(s, laid, NEXT);
  // the same box and scale with more room over it: a point lifted by a share of the width of the plane stands that much higher on the stage
  const unit = (laid.y1 - laid.y0) / (2 * NEXT_REACH);
  const room: Plane = { key: "lift", spec: { ...NEXT.spec, yMax: NEXT_REACH + LIFT_ROOM } };
  const lifted = FOURWAY.map((q, i): Point => [q[0], q[1] + ((LIFT_FROM + (LIFT_OVER * i) / TURN_PIECES) * w) / unit]);
  const spiral = traceIn(s, { ...laid, y1: laid.y1 + LIFT_ROOM * unit }, room, { key: "lift", pts: lifted }, { tone: "one", weight: PATH }, 0);
  s.cue(spiral, "n", TURN_PIECES, TRACE_AT, TRACE_SECONDS);
  const foot = placeIn(laid, NEXT.spec, [0, 0]);
  const top: Point = [foot[0], foot[1] + up];
  const axis = s.seg(foot[0], foot[1], top[0], top[1], { tone: "muted", weight: AXIS_WEIGHT });
  const head = unitsOf(s.narrow, THIRD_HEAD_PX);
  [-1, 1].forEach((side) => s.seg(top[0], top[1], top[0] + side * head * THIRD_HEAD_SHARE, top[1] - head, { tone: "muted", weight: AXIS_WEIGHT }));
  s.say(axis, "third.name", { tone: "ink", sides: ["right", "above", "left"] });
  keyIn(s, panel, NEXT_ENTRIES);
  return [path, loop, axis, spiral];
}

export const MORE: Plan[] = [
  { id: "midpoint", layout: "pair", build: midpoint },
  { id: "four", layout: "pair", build: four },
  { id: "halve", layout: "rows", acts: ["halve"], build: halve },
  { id: "order", layout: "rows", build: order },
  { id: "cost", layout: "rows", acts: ["aim"], build: cost },
  { id: "tiny", layout: "rows", build: tiny },
  { id: "next", layout: "solo", build: next },
];
