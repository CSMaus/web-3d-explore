import { PLATE_GAP, TITLES, fractionOf, heightOf, nameGap, speedo, splitDown, towards, unitOf, widthOf } from "@/scenes/chaos/speedKit";
import { squeezeOf } from "@/scenes/chaos/speedLens";
import { WAY, chartOf, middleOf } from "@/scenes/chaos/speedSpecs";
import type { Chart } from "@/scenes/chaos/speedSpecs";
import { frameBox, graphEdge, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { propsOf } from "@/scenes/stage/parts";
import { plain, plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import { GAPS_SECONDS, GAP_ORDERS, MOMENT, SIDE_AFTER, SIDE_BEFORE, brakeSpeed, brakeWay, gapOf, meanAfter, meanBefore, meanOn } from "@/systems/derivative";

/**
 * steps 1 to 5 of the page on the derivative (ask, average, squeeze, limit, derivative): one line of thought on one graph of the way of the braking
 * car. the graph, its curve and the point of the moment are the same on every one of them; the steps add the speedometer, the secant with its triangle,
 * the lens and the numbers of the gap, the number line of the limit, and the record ds/dt
 */

// the room a formula of two rows keeps for itself in the side panel, in stage units on a wide stage and on a phone
const FORMULA_ROOM = { wide: 12, narrow: 22 };
// the gaps, in heights of the main text, from a formula to the end of a tie that leaves it, and from a leg of a triangle to the text that names it
const TIE_OFFSET = 0.8;
// the secant of the step average reaches this many seconds past its two points
const SECANT_PAST = 0.5;
// how far over the top of the vertical leg the number of the rise stands, in pixels, above the text's own half height
const DS_RISE_PX = 28;
// the gap of the small triangle on the step derivative, in seconds: wide enough for its legs to be seen and tied to the record
const SMALL_GAP = 0.5;
// the width of a glyph of a formula in heights of its text
const FORMULA_CHARS = { average: 14, limit: 20, derivative: 12 };

const titled = (s: Sheet, c: Chart): { axes: string; curve: string } => ({ axes: s.graph(c.box, c.spec, TITLES), curve: s.curve(c.box, c.spec, brakeWay) });

/** the room of a formula of two rows and the room for what stands under it, in the side panel */
function panelOf(s: Sheet): [Box, Box] {
  return splitDown(s.lay.side, s.narrow ? FORMULA_ROOM.narrow : FORMULA_ROOM.wide);
}

/** the right angle at the end of the way: the legs of the triangle under the secant through two points of the curve, from the left point to the right */
function triangle(s: Sheet, c: Chart, from: number, gap: number): { legH: string; legV: string; low: Point; high: Point; corner: Point } {
  const [low, high, corner] = [c.at(from, brakeWay(from)), c.at(from + gap, brakeWay(from + gap)), c.at(from + gap, brakeWay(from))];
  const legH = s.seg(low[0], low[1], corner[0], corner[1], { tone: "ink" });
  const legV = s.seg(corner[0], corner[1], high[0], high[1], { tone: "one", weight: 2 });
  return { legH, legV, low, high, corner };
}

// --- step 1, ask ---

function ask(s: Sheet): string[] {
  const c = chartOf(s.lay.chart, WAY);
  const { axes, curve } = titled(s, c);
  const at = c.at(MOMENT, brakeWay(MOMENT));
  const dot = s.dot(at[0], at[1], { tone: "one" });
  const dial = speedo(s, s.lay.side);
  // the reading of the speedometer is tied to the point it is read at; the engine finds the way that crosses nothing
  s.tie(dot, at, dial.reading, dial.readingAt, { tone: "muted" });
  return [axes, curve, dot];
}

// --- step 2, average ---

function average(s: Sheet): string[] {
  const c = chartOf(s.lay.chart, WAY);
  titled(s, c);
  const gap = GAPS_SECONDS[0];
  const rate = meanAfter(brakeWay, MOMENT, gap);
  const [a, b] = [c.at(MOMENT, brakeWay(MOMENT)), c.at(MOMENT + gap, brakeWay(MOMENT + gap))];
  const secantAt = (t: number): Point => c.at(t, brakeWay(MOMENT) + rate * (t - MOMENT));
  const [from, to] = [secantAt(MOMENT - SECANT_PAST), secantAt(MOMENT + gap + SECANT_PAST)];
  const secant = s.seg(from[0], from[1], to[0], to[1], { tone: "two", weight: 2 });
  const { legH, legV, corner } = triangle(s, c, MOMENT, gap);
  s.dot(a[0], a[1], { tone: "one" });
  s.dot(b[0], b[1], { tone: "sky" });
  const label = heightOf(s, "label");
  const [room, rest] = panelOf(s);
  const [dtText, dsText] = [`Δt = ${plain(gap)} ${unitOf(s, "s")}`, `Δs = ${plain(rate * gap)} ${unitOf(s, "m")}`];
  // each number stands at its own leg on both stages: under the horizontal one, from its left end on, and over the top of the vertical one, clear of the curve that rises there
  // and of the end of the secant; the text is centred at the middle of the room it takes
  s.lit(a[0] + nameGap(s) + widthOf(s, dtText, "label") / 2, a[1] - label / 2 - nameGap(s), dtText, { align: "center", tone: "ink" });
  s.lit(b[0], b[1] + label / 2 + unitsOf(s.narrow, DS_RISE_PX), dsText, { align: "center", tone: "one" });
  const [cx, cy] = middleOf(room);
  const em = heightOf(s, "main");
  const formula = s.formula(() => `\\frac{${inColour(ROLE_TONES.one, "\\Delta s")}}{\\Delta t}=${plain(rate)}\\ \\text{${unitOf(s, "ms")}}`, cx, cy, { chars: FORMULA_CHARS.average, rows: 2 });
  const spots = fractionOf(s, formula);
  const [midV, midH]: Point[] = [[corner[0], (corner[1] + b[1]) / 2], [(a[0] + corner[0]) / 2, a[1]]];
  s.tie(formula, towards(spots.top, midV, TIE_OFFSET * em), legV, midV, { tone: "one" });
  s.tie(formula, towards(spots.bottom, midH, TIE_OFFSET * em), legH, midH, { tone: "ink" });
  // the speedometer stays as a side item under the formula on a wide stage; a phone has no room for it
  speedo(s, rest, { side: 1, hide: true });
  return [legH, legV, secant];
}

// --- step 3, squeeze ---

// the box of the lens in the graph: the shares of its width and height it stands at, in the empty corner over the curve
const LENS = { left: 0.03, right: 0.38, bottom: 0.64, top: 0.98 };
// the columns of the numbers of the gap under the graph on a phone, as shares of the width of the panel
const COLUMNS = [0.14, 0.46, 0.8];
const ROW_GAP = { wide: 7, narrow: 0 };
// how far from the right edge of the panel the middle of a number of the gap stands on a wide stage
const VALUE_LEFT = 6;

// the three numbers of the gap, each worked out from the length of the gap and its side
type Gap = { head: (s: Sheet) => string; of: (gap: number, side: number) => number; digits: number };
const GAP_ROWS: Gap[] = [
  { head: (s) => `Δt, ${unitOf(s, "s")}`, of: (gap) => gap, digits: 5 },
  { head: (s) => `Δs, ${unitOf(s, "m")}`, of: (gap, side) => meanOn(side, gap) * gap, digits: 5 },
  { head: (s) => `Δs/Δt, ${unitOf(s, "ms")}`, of: (gap, side) => meanOn(side, gap), digits: 5 },
];
// the side a value of the picture stands for: it is the switch, which runs between 0 and 1 while it turns
const BEFORE_FROM = 0.5;

function squeeze(s: Sheet): string[] {
  const c = chartOf(s.lay.chart, WAY);
  titled(s, c);
  const [w, h] = [c.box.x1 - c.box.x0, c.box.y1 - c.box.y0];
  const lens = { lx0: c.box.x0 + LENS.left * w, lx1: c.box.x0 + LENS.right * w, ly0: c.box.y0 + LENS.bottom * h, ly1: c.box.y0 + LENS.top * h };
  const picture = s.own("squeeze", squeezeOf(WAY, brakeWay), { ...propsOf(c.box), ...lens, gap: gapOf(GAP_ORDERS.min), before: SIDE_AFTER });
  // the slider sets the gap of the picture, the switch its side; the numbers are read from the picture, so they can never disagree with it
  s.act("gap", (value) => ({ [picture]: { gap: gapOf(value) } }));
  s.act("side", (value) => ({ [picture]: { before: value } }));
  const area = s.lay.side;
  const [lab, num] = [heightOf(s, "label"), heightOf(s, "number")];
  GAP_ROWS.forEach((row, k) => {
    const start = row.of(gapOf(GAP_ORDERS.min), SIDE_AFTER);
    const head = row.head(s);
    const at: [number, number] = s.narrow ? [area.x0 + COLUMNS[k] * (area.x1 - area.x0), area.y1 - lab - lab / 2 - num / 2 - PLATE_GAP] : [area.x1 - VALUE_LEFT, (area.y0 + area.y1) / 2 + (1 - k) * ROW_GAP.wide];
    if (s.narrow) s.lit(at[0], area.y1 - lab, head, { align: "center", tone: "muted" });
    else s.lit(area.x0 + nameGap(s) + widthOf(s, head, "label") / 2, at[1], head, { align: "center", tone: "muted" });
    // the numbers are the same item on both stages (a linked item has one look), so they are centred on both
    const value = s.num(at[0], at[1], start, { align: "center", tone: "ink", digits: row.digits, solo: true });
    s.link(value, "value", (read) => row.of(read.value(picture, "gap"), read.value(picture, "before") >= BEFORE_FROM ? SIDE_BEFORE : SIDE_AFTER));
  });
  return [picture];
}

// --- step 4, limit ---

// the numbers on the line run from 7 to 13; the lines of numbers over the line, the first near it, the second over the first
const LINE = { from: 7, to: 13 };
const LANES = [3.6, 8.4];
const LANES_NARROW = [9, 18.5, 28];
const MARK_SIZE = 6;
const TICKS_BELOW = { wide: 3.6, narrow: 9 };
const NUMBER_GAP = 1.2;
// the chart that stays beside the line on a wide stage: a frame of the field in percent
const SMALL_CHART = [2, 28, 56, 96] as const;
// the line stands from x0 to x1 at the height ya; the height of the formula under it; the size of the dots of the means
const LINE_AT = { wide: [12, 88, 27], narrow: [8, 92, 64] } as const;
const FORMULA_AT = { wide: 13, narrow: 36 };
const MEAN_SIZE = 3;
// the digits the means are written with
const NUMBER_DIGITS = 5;

/**
 * the lane over the line each mean speed stands in: the nearest to 10 in the second; on a phone the farthest in the third, where its number
 * clears the others, which are wider than the room there is beside it
 */
const laneOf = (k: number, narrow: boolean): number => (k === GAPS_SECONDS.length - 1 ? 1 : narrow && k === 0 ? 2 : 0);

function limit(s: Sheet): string[] {
  const n = s.narrow;
  const small = chartOf(frameBox(n, SMALL_CHART, graphEdge(n)), WAY);
  s.graph(small.box, WAY, { ...TITLES, hideTitles: true, hide: true, side: 1 });
  s.curve(small.box, WAY, brakeWay, { hide: true, side: 1 });
  const [near, far] = [small.at(MOMENT, brakeWay(MOMENT)), small.at(MOMENT + GAPS_SECONDS[2], brakeWay(MOMENT + GAPS_SECONDS[2]))];
  s.dot(near[0], near[1], { tone: "one", hide: true, side: 1 });
  s.dot(far[0], far[1], { tone: "sky", hide: true, side: 1 });
  const [x0, x1, ya] = n ? LINE_AT.narrow : LINE_AT.wide;
  const at = (v: number): number => x0 + ((v - LINE.from) / (LINE.to - LINE.from)) * (x1 - x0);
  const line = s.scale(x0, ya, x1, ya, LINE.to - LINE.from, { tone: "muted" });
  const [lanes, below] = [n ? LANES_NARROW : LANES, n ? TICKS_BELOW.narrow : TICKS_BELOW.wide];
  for (let v = LINE.from; v <= LINE.to; v += 1) s.num(at(v), ya - below, v, { tone: v === brakeSpeed(MOMENT) ? "ink" : "muted", whole: true });
  s.dot(at(brakeSpeed(MOMENT)), ya, { tone: "ink", size: MARK_SIZE });
  const sides: { means: number[]; to: number }[] = [
    { means: GAPS_SECONDS.map((g) => meanAfter(brakeWay, MOMENT, g)), to: -1 },
    { means: GAPS_SECONDS.map((g) => meanBefore(brakeWay, MOMENT, g)), to: 1 },
  ];
  for (const side of sides) {
    side.means.forEach((mean, k) => {
      const lane = lanes[laneOf(k, n)];
      s.dot(at(mean), ya, { tone: "sky", size: MEAN_SIZE });
      s.seg(at(mean), ya, at(mean), ya + lane, { tone: "muted" });
      // the farthest mean on the right of a phone stands left of its line, since there is no room right of it
      const toward = n && k === 0 ? -1 : side.to;
      // centred, as every stage names it, at the middle of the room the number takes beside its line
      s.num(at(mean) + toward * (NUMBER_GAP + widthOf(s, plainTo(mean, NUMBER_DIGITS), "number") / 2), ya + lane, mean, { tone: "sky", align: "center", digits: NUMBER_DIGITS });
    });
  }
  const formula = s.formula(() => `\\lim_{\\Delta t\\to 0}\\frac{\\Delta s}{\\Delta t}=${plain(brakeSpeed(MOMENT))}\\ \\text{${unitOf(s, "ms")}}`, (x0 + x1) / 2, n ? FORMULA_AT.narrow : FORMULA_AT.wide, { chars: FORMULA_CHARS.limit, rows: 2 });
  return [line, formula];
}

// --- step 5, derivative ---

// the limit changes into the record ds/dt: it fades out after this many seconds, and the record and its ties come in after it
const CHANGE_AT = ENTER_AFTER + 1.2;
const CHANGE_OVER = 0.5;
const RECORD_AT = CHANGE_AT + CHANGE_OVER;

function derivative(s: Sheet): string[] {
  const c = chartOf(s.lay.chart, WAY);
  const { axes, curve } = titled(s, c);
  const a = c.at(MOMENT, brakeWay(MOMENT));
  s.dot(a[0], a[1], { tone: "one" });
  const { legH, legV, low, corner, high } = triangle(s, c, MOMENT, SMALL_GAP);
  const [room, rest] = splitDown(s.lay.side, s.narrow ? FORMULA_ROOM.narrow : FORMULA_ROOM.wide);
  const [cx, cy] = middleOf(room);
  const em = heightOf(s, "main");
  const was = s.formula(() => `\\lim_{\\Delta t\\to 0}\\frac{${inColour(ROLE_TONES.one, "\\Delta s")}}{\\Delta t}`, cx, cy, { chars: FORMULA_CHARS.limit / 2, rows: 2 });
  const now = s.formula(() => `\\frac{${inColour(ROLE_TONES.one, "ds")}}{dt}=${plain(brakeSpeed(MOMENT))}\\ \\text{${unitOf(s, "ms")}}`, cx, cy, { chars: FORMULA_CHARS.derivative, rows: 2 }, { at: RECORD_AT });
  s.cue(was, "alpha", 0, CHANGE_AT, CHANGE_OVER);
  const spots = fractionOf(s, now);
  const [midV, midH]: Point[] = [[corner[0], (corner[1] + high[1]) / 2], [(low[0] + corner[0]) / 2, low[1]]];
  s.tie(now, towards(spots.top, midV, TIE_OFFSET * em), legV, midV, { tone: "one", at: RECORD_AT });
  s.tie(now, towards(spots.bottom, midH, TIE_OFFSET * em), legH, midH, { tone: "ink", at: RECORD_AT });
  // the speedometer under the record on a wide stage; a phone has the room of the record only
  speedo(s, rest, { hide: true });
  return [now, legH, legV, axes, curve];
}

export const OPEN: Plan[] = [
  { id: "ask", layout: "pair", build: ask },
  { id: "average", layout: "source", build: average },
  { id: "squeeze", layout: "pair", acts: ["gap", "side"], build: squeeze },
  { id: "limit", layout: "source", build: limit },
  { id: "derivative", layout: "source", build: derivative },
];
