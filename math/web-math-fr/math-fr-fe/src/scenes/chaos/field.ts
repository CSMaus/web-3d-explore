import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { arcOf, needleTip } from "@/scenes/chaos/dial";
import type { Dial } from "@/scenes/chaos/dial";
import { clamp01, lerp, sDot, sLine, withAlpha } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { shareAt } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, frameOf, labelOf, numberOf, pathOf, scaleOf, segmentOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { Side } from "@/scenes/stage/place";
import type { Ctx, Cue, CustomItem } from "@/scenes/stage/types";
import { integrate } from "@/systems/flow";
import type { Field } from "@/systems/flow";

// the rule of the page: the amount falls at K times itself, per hour
const K = 0.8;
const HIGH = 10;
const LOW = 5;
const HOUR = 1;
const QUARTER = 0.25;
const COARSE = 1 / 12;
const FINE = 1 / 60;
const MINUTES = 60;
const HALF_LIFE = Math.LN2 / K;
const PIECE = 0.5;
const CENTRE = 0.5;
const ROUND_OFF = 1e-9;
const SAME = 1e-6;

// what the readers can choose: the start of the curve, in units, and the count of the quarters of an hour taken
export const START_RANGE = { min: 0.5, max: 10.5, step: 0.1 };
const START_AT = 6;
const TENTHS = 10;
export const QUARTERS = 4;

// the graph: time across from GX0, amount up from GY0; the axis of time is drawn to T_EARLY hours at first and to T_SPAN later
const GX0 = 36;
const GX1 = 95;
const GY0 = 14;
const GY1 = 64;
const T_SPAN = 3;
const T_EARLY = 1.5;
const AMAX = 11;
const GX_PER = (GX1 - GX0) / T_SPAN;
const GY_PER = (GY1 - GY0) / AMAX;
const gx = (t: number) => GX0 + t * GX_PER;
const gy = (v: number) => GY0 + v * GY_PER;

/** the amount a pointer height on the stage stands for, in tenths, held to the range */
export const startAt = (y: number) => Math.max(START_RANGE.min, Math.min(START_RANGE.max, Math.round(((y - GY0) / GY_PER) * TENTHS) / TENTHS));

// the exact curve, worked out once by the page's own integrator for a start of 1; every other start is a multiple of it
const decay: Field = ([x]) => [-K * x];
const CURVE_N = 120;
const DT = T_SPAN / CURVE_N;
const UNIT_CURVE = Array.from(integrate(decay, [1], DT, CURVE_N + 1, "rk4").xs);
const AT_HOUR = Math.round(HOUR / DT);
const AT_EARLY = Math.round(T_EARLY / DT);
const speedOf = (v: number) => K * v;
const curvePts = (start: number, upTo = CURVE_N): Point[] => UNIT_CURVE.slice(0, upTo + 1).map((u, i): Point => [gx(i * DT), gy(start * u)]);
const answerPts = curvePts(HIGH);
const EARLY_SHARE = shareAt(answerPts, AT_EARLY);
const TRUE_HOUR = HIGH * UNIT_CURVE[AT_HOUR];
/** the point of the true curve from the start of the page at a time */
const onCurve = (t: number): Point => {
  const u = Math.max(0, Math.min(CURVE_N - 1, t / DT));
  const i = Math.floor(u);
  return [gx(u * DT), gy(HIGH * lerp(UNIT_CURVE[i], UNIT_CURVE[i + 1], u - i))];
};

// the walks of the computer, by Euler's method: the amount at the end of every step
const walkOf = (h: number): number[] => Array.from(integrate(decay, [HIGH], h, Math.round(HOUR / h) + 1, "euler").xs);
const QUARTER_WALK = walkOf(QUARTER);
const quarterPts: Point[] = QUARTER_WALK.map((v, i): Point => [gx(i * QUARTER), gy(v)]);
const FORECAST_END = HIGH - speedOf(HIGH) * HOUR;
const forecastAt = (t: number): Point => [gx(t), gy(HIGH - speedOf(HIGH) * t)];
const POLY_N = 60;
const COARSE_JUMP = Math.round(COARSE / FINE);
const JOINT_SIZE = 3.5;
const ANSWER_UNDER = 0.45;
const COARSE_WALK = walkOf(COARSE);
const FINE_WALK = walkOf(FINE);
/** the broken line of a walk with steps of h hours, at the POLY_N + 1 moments of the finest walk */
const polyOf = (w: number[], h: number): number[] =>
  Array.from({ length: POLY_N + 1 }, (_, j) => {
    const u = (j * FINE) / h;
    const i = Math.min(w.length - 2, Math.floor(u + ROUND_OFF));
    return lerp(w[i], w[i + 1], u - i);
  });
const COARSE_POLY = polyOf(COARSE_WALK, COARSE);
const FINE_POLY = polyOf(FINE_WALK, FINE);
const wayOf = (fine: number): Point[] => COARSE_POLY.map((c, j): Point => [gx(j * FINE), gy(lerp(c, FINE_POLY[j], fine))]);
const walkEnd = (fine: number) => lerp(COARSE_POLY[POLY_N], FINE_POLY[POLY_N], fine);

// the vessel of the medicine, on the left, with its scale of 10 divisions; the level is drawn at the scale of the graph
const VX0 = 5;
const VX1 = 16;
const VX_MID = (VX0 + VX1) / 2;
const WALL = 0.8;
const VESSEL_HEAD = 2;
const VESSEL_LABEL_Y = 72.5;
const LEVEL_RISE = 3;
const SCALE_X = VX1 + 2;
const TIE_X0 = VX1 + 4.5;
const TIE_X1 = GX0 - 9;

// the dial of the speed of removal, on the right of the vessel's graph
const DIAL: Dial = { x: 80, y: 52, r: 9, max: HIGH, needle: 7.5 };
const NUMBER_RISE = 3.3;
const LABEL_RISE = 9;
const CALC_DROP = 5;

// the marks of the axes
const TIME_DIVS = 12;
const TICK_EVERY = 0.5;
const TICK_DROP = 3.2;
const TICK_LEFT = 2.2;
const TIME_LABEL_Y = 7.5;
const TIME_LABEL_GAP = 3;
const AMOUNT_LABEL_Y = 68.5;
const AMOUNT_LABEL_GAP = 4;
const AMOUNT_TICKS = [0, LOW, HIGH];
const EARLY_DRAW = T_EARLY / T_SPAN;

// the weights of lines, in pixels, and the radii of dots
const LINE_W = 3;
const CURVE_W = 2.5;
const THIN_W = 1;
const DASH = [4, 3];
const DOT_SIZE = 4;
const HANDLE_SIZE = 6;

// the direction field: rows of strokes from the top, columns every COLS_PER_HOUR to the hour
const ROWS = 10;
const COLS_PER_HOUR = 8;
const COLS_MAX = T_SPAN * COLS_PER_HOUR;
const FIELD_LEN = 3;
const FIELD_W = 1.4;
const LIT_W = 2.6;
const FIELD_ALPHA = 1;
// a stroke is lit when its place has been passed by the riding point and lies within this many stage units of the curve
const LIT_BAND = 3;
const NO_RIDE = -1;
const FIELD_DIM = 0.45;
const PALE = 0.35;
const PALE_STARTS = [2, 4, 8, HIGH];

// the equal halvings: marks on the curve every half-life, and the brackets under the axis
const BRACKET_Y = 6;
const BRACKET_TICK = 1;
const BRACKET_NUMBER_DROP = 3.4;
const MARK_RISE = 4.2;
const MARK_SIDE = 2;

// numbers beside the curve at one hour, and beside the pieces
const END_SIDE = 2;
const ANSWER_SIDE = 2;
const END_DROP = 4.6;
const END_GAP = 6;
const PIECE_SIDE = 2.5;
const PIECE_RISE = 3;
const START_NUMBER_GAP = 16;
const QUARTER_END_SIDE = 2.5;
const GUESS_LABEL_SIDES: Side[] = ["below", "right below", "left below"];
const ANSWER_LINE = { x: 98, y: 56 };
const GUESS_NUMBER_SIDE = 3.5;
const QUARTER_RISE = 4;
const QUARTER_SIDE = 1.5;
const RULE_X = 50;
const RULE_Y = 57;
const TERM_Y = 46;
const ANSWER_X = 1.4;
const ANSWER_RISE = 3.5;
const PIECE_LABEL_X = 64;
const PIECE_LABEL_Y = 22;

// the timing of a step in seconds from its entry
const BEGIN = 0.5;
const LINE_OVER = 1.2;
const POINT_OVER = 0.3;
const ROWS_OVER = 2.5;
const RIDE_OVER = 3.5;
const SHRINK_AT = 1.8;
const SHRINK_OVER = 0.8;
const SPAN_OVER = 1;
const MARK_GAP = 0.7;
const FADE_IN_OVER = 1;

const trim = (v: number) => String(Number(v.toFixed(2)));
const fixed = (v: number) => v.toFixed(2);
/** an amount in the form the texts give it: the amount after the hour of quarters is written with two places, 4.10 */
const form = (v: number) => (Math.abs(v - QUARTER_WALK[QUARTERS]) < SAME ? fixed(v) : trim(v));
const perHour = (v: number) => L("{{n}} an hour", { n: trim(v) });
const downHour = (v: number) => L("{{n}} down an hour", { n: trim(v) });
const minutes = (v: number) => L("{{n}} min", { n: Math.round(v) });
const startNumber = (v: number) => L("Start: {{x}}", { x: trim(v) });
/** the sum of the dial: the speed of removal as a part of the amount present */
const ruleText = (amount: number) => `${K} × ${form(amount)} = ${trim(speedOf(amount))}`;

/** one entry for every id, made from the number of the id in its list */
const byId = <Id extends string, V>(ids: readonly Id[], make: (i: number) => V) => Object.fromEntries(ids.map((id, i) => [id, make(i)])) as Record<Id, V>;

const TICK_IDS = ["tn1", "tn2", "tn3", "tn4", "tn5", "tn6"] as const;
const AMOUNT_IDS = ["an0", "an5", "an10"] as const;
const QUARTER_IDS = ["q1", "q2", "q3", "q4"] as const;
const QUARTER_NUMBER_IDS = ["qn1", "qn2", "qn3", "qn4"] as const;
const HALVINGS = 3;
const HALF_IDS = ["h1", "h2", "h3"] as const;
const HALF_NUMBER_IDS = ["hn1", "hn2", "hn3"] as const;
const BRACKET_IDS = ["br1", "br2", "br3"] as const;
const BRACKET_NUMBER_IDS = ["bn1", "bn2", "bn3"] as const;

const MARK_AT = Array.from({ length: HALVINGS + 1 }, (_, i) => i * HALF_LIFE);
const markPoint = (i: number): Point => [gx(MARK_AT[i]), gy(HIGH / 2 ** i)];
/** the bracket under the axis between the marks i and i + 1 */
const bracketPts = (i: number): Point[] => [[gx(MARK_AT[i]), BRACKET_Y + BRACKET_TICK], [gx(MARK_AT[i]), BRACKET_Y], [gx(MARK_AT[i + 1]), BRACKET_Y], [gx(MARK_AT[i + 1]), BRACKET_Y + BRACKET_TICK]];

/** the direction field: every stroke is as steep as the rule says at its place; the strokes near the riding point are lit */
const fieldItem: CustomItem<"rows" | "ride" | "span"> = {
  kind: "custom",
  props: ["rows", "ride", "span"],
  draw: ({ pen, st }: Ctx, p: Record<"rows" | "ride" | "span", number>) => {
    const rider = p.ride >= 0 ? onCurve(p.ride) : null;
    for (let r = 0; r < ROWS; r += 1) {
      const show = clamp01(p.rows - r);
      if (show <= 0) continue;
      const v = (AMAX * (ROWS - r - CENTRE)) / ROWS;
      const angle = Math.atan2(-speedOf(v) * GY_PER, GX_PER);
      const dx = (Math.cos(angle) * FIELD_LEN * show) / 2;
      const dy = (Math.sin(angle) * FIELD_LEN * show) / 2;
      for (let c = 0; c < COLS_MAX; c += 1) {
        const t = (c + CENTRE) / COLS_PER_HOUR;
        if (t > p.span) continue;
        const [x, y] = [gx(t), gy(v)];
        const lit = rider !== null && t <= p.ride && Math.abs(y - onCurve(t)[1]) < LIT_BAND;
        withAlpha(pen, FIELD_ALPHA, () => sLine(pen, st, [[x - dx, y - dy], [x + dx, y + dy]], lit ? TWO : MUTED, lit ? LIT_W : FIELD_W));
      }
    }
  },
};

/** the first forecast: a straight line down from the start, solid up to `solid` hours and dashed after, drawn to `draw` hours */
const forecastItem: CustomItem<"draw" | "solid"> = {
  kind: "custom",
  props: ["draw", "solid"],
  draw: ({ pen, st }: Ctx, p: Record<"draw" | "solid", number>) => {
    const solid = Math.min(p.solid, p.draw);
    if (solid > 0) sLine(pen, st, [forecastAt(0), forecastAt(solid)], TWO, LINE_W);
    if (p.draw > solid) {
      pen.ctx.setLineDash(DASH);
      sLine(pen, st, [forecastAt(solid), forecastAt(p.draw)], TWO, LINE_W);
      pen.ctx.setLineDash([]);
    }
  },
  marks: ({ st }: Ctx, p: Record<"draw" | "solid", number>) => (p.draw > 0 ? [{ pts: [forecastAt(0), forecastAt(p.draw)], r: half(st, LINE_W) }] : []),
};

/** the walk of the computer, turned part way from steps of 5 minutes to steps of 1 minute */
const walkItem: CustomItem<"fine"> = {
  kind: "custom",
  props: ["fine"],
  draw: ({ pen, st }: Ctx, p: Record<"fine", number>) => {
    const pts = wayOf(p.fine);
    sLine(pen, st, pts, TWO, LINE_W);
    // the joints of the coarse line, which turn into the finer line
    withAlpha(pen, 1 - p.fine, () => pts.forEach(([x, y], j) => j % COARSE_JUMP === 0 && sDot(pen, st, x, y, JOINT_SIZE, TWO)));
  },
  marks: ({ st }: Ctx, p: Record<"fine", number>) => [{ pts: wayOf(p.fine), r: half(st, LINE_W) }],
};

/** the curves of earlier starts, pale, up to the end of the early axis */
const paleItem: CustomItem<never> = {
  kind: "custom",
  props: [],
  draw: ({ pen, st }: Ctx) => PALE_STARTS.forEach((s) => sLine(pen, st, curvePts(s, AT_EARLY), ONE, THIN_W)),
};

/** the curve from the start the reader chose */
const ownItem: CustomItem<"start"> = {
  kind: "custom",
  props: ["start"],
  draw: ({ pen, st }: Ctx, p: Record<"start", number>) => sLine(pen, st, curvePts(p.start, AT_EARLY), ONE, CURVE_W),
  marks: ({ st }: Ctx, p: Record<"start", number>) => [{ pts: curvePts(p.start, AT_EARLY), r: half(st, CURVE_W) }],
};

const items = {
  field: fieldItem,
  pale: paleItem,
  vessel: frameOf(() => MUTED, THIN_W),
  vesselScale: scaleOf(() => MUTED, HIGH),
  level: barOf(() => SKY),
  levelNo: numberOf(() => INK, "center", form),
  lblVessel: labelOf(() => MUTED, "left"),
  dial: pathOf(() => MUTED, arcOf(DIAL), THIN_W),
  dialLabel: labelOf(() => MUTED, "center"),
  needle: segmentOf(() => TWO, LINE_W),
  speedNo: numberOf(() => INK, "center", perHour),
  calcRule: labelOf(() => INK, "center"),

  timeAxis: scaleOf(() => MUTED, TIME_DIVS),
  amountAxis: segmentOf(() => MUTED, THIN_W),
  lblTime: labelOf(() => MUTED, "right"),
  lblAmount: labelOf(() => MUTED, "left"),
  ...byId(TICK_IDS, () => numberOf(() => MUTED, "center", trim)),
  ...byId(AMOUNT_IDS, () => numberOf(() => MUTED, "right", trim)),
  tie: segmentOf(() => MUTED, THIN_W),
  levelDot: dotOf(() => SKY),

  forecast: forecastItem,
  guessDot: dotOf(() => TWO),
  calcNaive: labelOf(() => INK, "left", { of: "guessDot", sides: ["right", "right above", "right below"] }),
  guessNo: numberOf(() => MUTED, "left", trim),
  lblGuess: labelOf(() => TWO, "left", { of: "guessDot", sides: GUESS_LABEL_SIDES }),
  answerLine: labelOf(() => INK, "right"),
  quarterWalk: pathOf(() => TWO, quarterPts, LINE_W),
  ...byId(QUARTER_IDS, () => dotOf(() => TWO)),
  ...byId(QUARTER_NUMBER_IDS, (i) => numberOf(() => INK, "left", i + 1 < QUARTERS ? trim : fixed)),

  lblPiece: labelOf(() => TWO, "left"),
  walkNo: numberOf(() => TWO, "right", fixed),
  trueDot: dotOf(() => ONE),
  trueNo: numberOf(() => ONE, "right", trim),

  answer: pathOf(() => ONE, answerPts, CURVE_W),
  walk: walkItem,
  hourLine: segmentOf(() => MUTED, THIN_W),
  walkDot: dotOf(() => TWO),
  lblAnswer: labelOf(() => ONE, "left"),
  lblRule: labelOf(() => INK, "left"),
  lblTerm: labelOf(() => ONE, "left"),

  piece5: segmentOf(() => TWO, LINE_W),
  dot5: dotOf(() => INK),
  rate10No: numberOf(() => INK, "left", downHour),
  rate5No: numberOf(() => INK, "left", downHour),
  rider: dotOf(() => INK),

  own: ownItem,
  handle: dotOf(() => INK),
  startNo: numberOf(() => INK, "right", startNumber),

  ...byId(HALF_IDS, () => dotOf(() => ONE)),
  ...byId(HALF_NUMBER_IDS, () => numberOf(() => INK, "left", trim)),
  ...byId(BRACKET_IDS, (i) => pathOf(() => MUTED, bracketPts(i), THIN_W)),
  ...byId(BRACKET_NUMBER_IDS, () => numberOf(() => MUTED, "center", minutes)),
};
type Is = typeof items;

// poses shared by steps
const vesselPose = (amount: number) => ({
  vessel: { x0: VX0, y0: GY0, x1: VX1, y1: gy(HIGH + VESSEL_HEAD) },
  vesselScale: { x0: SCALE_X, y0: GY0, x1: SCALE_X, y1: gy(HIGH) },
  level: { x: VX_MID, base: GY0, height: amount * GY_PER, width: VX1 - VX0 - 2 * WALL },
  levelNo: { x: VX_MID },
  lblVessel: { x: VX0, y: VESSEL_LABEL_Y, text: L("Medicine") },
});
const dialPose = (value: number) => ({
  dial: {},
  dialLabel: { x: DIAL.x, y: DIAL.y + DIAL.r + LABEL_RISE, text: L("Speed, units") },
  needle: { x0: DIAL.x, y0: DIAL.y },
  speedNo: { x: DIAL.x, y: DIAL.y + DIAL.r + NUMBER_RISE, value },
});
const calcPose = (amount: number) => ({ calcRule: { x: DIAL.x, y: DIAL.y - CALC_DROP, text: ruleText(amount) } });
/** the numbers under the time axis: the first `count` stand in the pose, the first `shown` of them at once and the rest wait for a cue */
const tickPose = (count: number, shown: number) =>
  byId(TICK_IDS.slice(0, count), (i) => ({ x: gx((i + 1) * TICK_EVERY), y: GY0 - TICK_DROP, value: (i + 1) * TICK_EVERY, alpha: i < shown ? 1 : 0 }));
const amountTickPose = byId(AMOUNT_IDS, (i) => ({ x: GX0 - TICK_LEFT, y: gy(AMOUNT_TICKS[i]), value: AMOUNT_TICKS[i] }));
const EARLY_TICKS = Math.round(T_EARLY / TICK_EVERY);
/** the axes: time drawn to a share of its length, with as many numbers as that share reaches */
const axesPose = (reach: number, ticks: number, shown = ticks) => ({
  timeAxis: { x0: gx(0), y0: GY0, x1: gx(T_SPAN), y1: GY0, draw: reach },
  amountAxis: { x0: GX0, y0: GY0, x1: GX0, y1: gy(AMAX) },
  lblTime: { x: GX0 - TIME_LABEL_GAP, y: TIME_LABEL_Y, text: L("Time, hours") },
  lblAmount: { x: GX0 - AMOUNT_LABEL_GAP, y: AMOUNT_LABEL_Y, text: L("Amount, units") },
  ...tickPose(ticks, shown),
  ...amountTickPose,
});
const earlyAxes = axesPose(EARLY_DRAW, EARLY_TICKS);
const fullAxes = axesPose(1, TICK_IDS.length);
const growingAxes = axesPose(EARLY_DRAW, TICK_IDS.length, EARLY_TICKS);
const tiePose = { tie: { x0: TIE_X0, x1: TIE_X1 }, levelDot: { x: GX0 } };
const answerPose = { answer: { draw: EARLY_SHARE } };
const hourPose = {
  trueDot: { x: gx(HOUR), y: gy(TRUE_HOUR), size: DOT_SIZE },
  trueNo: { x: gx(HOUR) - END_SIDE, y: gy(TRUE_HOUR) - END_DROP, value: TRUE_HOUR },
};

const appear = (item: keyof Is & string, at: number, over = POINT_OVER): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over }) as Cue<Is>;

/** the pose of the quarters of an hour taken so far: the walk, its dots with their numbers, the level and the dial */
const quartersPose = (taken: number) => {
  const amount = QUARTER_WALK[Math.round(taken)];
  const shown = (i: number) => (taken > i ? 1 : 0);
  return {
    level: { height: amount * GY_PER },
    speedNo: { value: speedOf(amount) },
    calcRule: { text: ruleText(amount) },
    quarterWalk: { draw: shareAt(quarterPts, Math.round(taken)) },
    ...byId(QUARTER_IDS, (i) => ({ x: quarterPts[i + 1][0], y: quarterPts[i + 1][1], size: DOT_SIZE, alpha: shown(i) })),
    // the number of the last dot stands right of it, where nothing is, the others above their dots
    ...byId(QUARTER_NUMBER_IDS, (i) => {
      const end = i + 1 === QUARTERS;
      return { x: quarterPts[i + 1][0] + (end ? QUARTER_END_SIDE : QUARTER_SIDE), y: quarterPts[i + 1][1] + (end ? 0 : QUARTER_RISE), value: QUARTER_WALK[i + 1], alpha: shown(i) };
    }),
  };
};

const pieceLabel = (fine: number) => L("Piece: {{n}} min", { n: Math.round((fine > 0 ? FINE : COARSE) * MINUTES) });

export const scene = defineScene({
  items,
  steps: [
    {
      id: "dose",
      pose: { ...vesselPose(HIGH), ...dialPose(speedOf(HIGH)), ...calcPose(HIGH) },
    },
    {
      id: "naive",
      pose: {
        ...vesselPose(HIGH),
        ...dialPose(speedOf(HIGH)),
        ...earlyAxes,
        ...tiePose,
        forecast: { draw: 0, solid: HOUR },
        guessDot: { x: gx(HOUR), y: gy(FORECAST_END), size: DOT_SIZE, alpha: 0 },
        calcNaive: { text: `${HIGH} − ${trim(speedOf(HIGH))} = ${trim(FORECAST_END)}`, alpha: 0 },
      },
      cues: [{ at: BEGIN, item: "forecast", prop: "draw", to: HOUR, over: LINE_OVER }, appear("guessDot", BEGIN + LINE_OVER), appear("calcNaive", BEGIN + LINE_OVER)],
    },
    {
      id: "wrong",
      pose: {
        ...vesselPose(QUARTER_WALK[1]),
        ...dialPose(speedOf(QUARTER_WALK[1])),
        ...calcPose(QUARTER_WALK[1]),
        ...earlyAxes,
        ...tiePose,
        forecast: { draw: HOUR, solid: QUARTER },
        guessDot: { x: gx(HOUR), y: gy(FORECAST_END), size: DOT_SIZE },
        q1: { x: quarterPts[1][0], y: quarterPts[1][1], size: DOT_SIZE },
      },
    },
    {
      id: "quarters",
      pose: {
        ...vesselPose(HIGH),
        ...dialPose(speedOf(HIGH)),
        ...calcPose(HIGH),
        ...earlyAxes,
        ...tiePose,
        forecast: { draw: HOUR, solid: QUARTER },
        guessDot: { x: gx(HOUR), y: gy(FORECAST_END), size: DOT_SIZE },
        quarterWalk: {},
      },
      acts: ["quarter"],
    },
    {
      id: "finer",
      pose: {
        ...earlyAxes,
        walk: { fine: 0 },
        lblPiece: { x: PIECE_LABEL_X, y: PIECE_LABEL_Y, text: pieceLabel(0) },
        walkNo: { x: gx(HOUR) - END_SIDE, y: gy(walkEnd(0)) - END_DROP - END_GAP },
        hourLine: { x0: gx(HOUR), y0: GY0, x1: gx(HOUR), y1: gy(TRUE_HOUR) },
        walkDot: { x: gx(HOUR), size: DOT_SIZE },
        ...hourPose,
        answer: { draw: EARLY_SHARE, alpha: 0 },
      },
      cues: [{ at: BEGIN, item: "answer", prop: "alpha", to: ANSWER_UNDER, over: FADE_IN_OVER }],
      acts: ["finer"],
    },
    {
      id: "term",
      pose: {
        ...earlyAxes,
        ...answerPose,
        lblAnswer: { x: onCurve(ANSWER_X)[0] + ANSWER_SIDE, y: onCurve(ANSWER_X)[1] + ANSWER_RISE, text: L("Answer") },
        lblRule: { x: RULE_X, y: RULE_Y, text: L("speed = 0.8 × amount") },
        lblTerm: { x: RULE_X, y: TERM_Y, text: L("Differential equation") },
      },
    },
    {
      id: "piece",
      pose: {
        ...earlyAxes,
        ...answerPose,
        forecast: { draw: HOUR, solid: HOUR },
        piece5: { x0: gx(HALF_LIFE), y0: gy(LOW), x1: gx(HALF_LIFE + HOUR), y1: gy(LOW - speedOf(LOW) * HOUR), draw: 0 },
        dot5: { x: gx(HALF_LIFE), y: gy(LOW), size: DOT_SIZE },
        rate10No: { x: gx(0) + PIECE_SIDE, y: gy(HIGH) + PIECE_RISE, value: speedOf(HIGH) },
        rate5No: { x: gx(HALF_LIFE) + PIECE_SIDE, y: gy(LOW) + PIECE_RISE, value: speedOf(LOW) },
      },
      cues: [
        { at: BEGIN, item: "forecast", prop: "draw", to: PIECE, over: SHRINK_OVER },
        { at: BEGIN, item: "piece5", prop: "draw", to: 1, over: LINE_OVER },
        { at: SHRINK_AT, item: "piece5", prop: "x1", to: gx(HALF_LIFE + PIECE), over: SHRINK_OVER },
        { at: SHRINK_AT, item: "piece5", prop: "y1", to: gy(LOW - speedOf(LOW) * PIECE), over: SHRINK_OVER },
      ],
    },
    {
      id: "field",
      pose: {
        ...earlyAxes,
        ...answerPose,
        field: { rows: 0, ride: 0, span: T_EARLY },
        rider: { x: GX0, y: gy(HIGH), size: DOT_SIZE },
      },
      cues: [
        { at: BEGIN, item: "field", prop: "rows", to: ROWS, over: ROWS_OVER },
        { at: BEGIN + ROWS_OVER, item: "field", prop: "ride", to: T_EARLY, over: RIDE_OVER },
      ],
    },
    {
      id: "starts",
      pose: {
        ...earlyAxes,
        answer: { draw: EARLY_SHARE, alpha: PALE },
        pale: { alpha: PALE },
        field: { rows: ROWS, ride: NO_RIDE, span: T_EARLY, alpha: FIELD_DIM },
      },
      acts: ["start"],
    },
    {
      id: "half",
      pose: {
        ...growingAxes,
        answer: { draw: EARLY_SHARE },
        field: { rows: ROWS, ride: NO_RIDE, span: T_EARLY, alpha: FIELD_DIM },
        ...byId(HALF_IDS, (i) => ({ x: markPoint(i + 1)[0], y: markPoint(i + 1)[1], size: DOT_SIZE, alpha: 0 })),
        ...byId(HALF_NUMBER_IDS, (i) => ({ x: markPoint(i + 1)[0] + MARK_SIDE, y: markPoint(i + 1)[1] + MARK_RISE, value: HIGH / 2 ** (i + 1), alpha: 0 })),
        ...byId(BRACKET_IDS, () => ({ alpha: 0 })),
        ...byId(BRACKET_NUMBER_IDS, (i) => ({ x: (gx(MARK_AT[i]) + gx(MARK_AT[i + 1])) / 2, y: BRACKET_Y - BRACKET_NUMBER_DROP, value: HALF_LIFE * MINUTES, alpha: 0 })),
      },
      cues: [
        { at: BEGIN, item: "timeAxis", prop: "draw", to: 1, over: SPAN_OVER },
        { at: BEGIN, item: "answer", prop: "draw", to: 1, over: SPAN_OVER },
        { at: BEGIN, item: "field", prop: "span", to: T_SPAN, over: SPAN_OVER },
        ...TICK_IDS.slice(EARLY_TICKS).map((id) => appear(id, BEGIN)),
        ...HALF_IDS.flatMap((id, i) => [appear(id, BEGIN + SPAN_OVER + i * MARK_GAP), appear(HALF_NUMBER_IDS[i], BEGIN + SPAN_OVER + i * MARK_GAP)]),
        ...BRACKET_IDS.flatMap((id, i) => [appear(id, BEGIN + SPAN_OVER + (i + 1) * MARK_GAP), appear(BRACKET_NUMBER_IDS[i], BEGIN + SPAN_OVER + (i + 1) * MARK_GAP)]),
      ],
    },
    {
      id: "next",
      pose: {
        ...fullAxes,
        answer: {},
        field: { rows: ROWS, ride: NO_RIDE, span: T_SPAN, alpha: FIELD_DIM },
        guessDot: { x: gx(HOUR), y: gy(FORECAST_END), size: DOT_SIZE },
        guessNo: { x: gx(HOUR) + GUESS_NUMBER_SIDE, y: gy(FORECAST_END), value: FORECAST_END },
        lblGuess: { text: L("First forecast") },
        answerLine: { x: ANSWER_LINE.x, y: ANSWER_LINE.y, text: L("Answer: {{a}}, not {{b}}", { a: fixed(TRUE_HOUR), b: trim(FORECAST_END) }) },
        ...hourPose,
      },
    },
  ],
  acts: {
    quarter: { start: QUARTERS, pose: quartersPose },
    finer: {
      start: 0,
      pose: (fine: number) => ({ walk: { fine }, lblPiece: { text: pieceLabel(fine) } }),
    },
    start: {
      start: START_AT,
      pose: (v: number) => ({ own: { start: v }, handle: { x: GX0, size: HANDLE_SIZE }, startNo: { x: GX0 - START_NUMBER_GAP, y: gy(v), value: v } }),
    },
  },
  links: [
    { item: "levelNo", prop: "value", of: (read) => read.value("level", "height") / GY_PER },
    { item: "levelNo", prop: "y", of: (read) => read.value("level", "base") + read.value("level", "height") + LEVEL_RISE },
    { item: "tie", prop: "y0", of: (read) => read.value("level", "base") + read.value("level", "height") },
    { item: "tie", prop: "y1", of: (read) => read.value("level", "base") + read.value("level", "height") },
    { item: "levelDot", prop: "y", of: (read) => read.value("level", "base") + read.value("level", "height") },
    { item: "needle", prop: "x1", of: (read) => needleTip(DIAL, read.value("speedNo", "value"))[0] },
    { item: "needle", prop: "y1", of: (read) => needleTip(DIAL, read.value("speedNo", "value"))[1] },
    { item: "walkNo", prop: "value", of: (read) => walkEnd(read.value("walk", "fine")) },
    { item: "walkNo", prop: "y", of: (read) => gy(walkEnd(read.value("walk", "fine"))) - END_DROP - END_GAP },
    { item: "rider", prop: "x", of: (read) => onCurve(read.value("field", "ride"))[0] },
    { item: "rider", prop: "y", of: (read) => onCurve(read.value("field", "ride"))[1] },
    { item: "walkDot", prop: "y", of: (read) => gy(walkEnd(read.value("walk", "fine"))) },
    { item: "handle", prop: "y", of: (read) => gy(read.value("own", "start")) },
  ],
});
