import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { arcOf, needleTip } from "@/scenes/chaos/dial";
import type { Dial } from "@/scenes/chaos/dial";
import { lerp, sLine } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { shareAt } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, labelOf, numberOf, pathOf, scaleOf, segmentOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { BarItem, Ctx, Cue, CustomItem, NumberItem } from "@/scenes/stage/types";
import { distanceAt, pieceWay, speedAt } from "@/systems/motion";

// the car of the story: braking from this speed, in metres a second, over this many seconds
const START_SPEED = 20;
const TIME_SPAN = 4;
const WAY_MAX = 80;
const SPEED_MAX = 20;
const HALF_SECOND = 0.5;

// what the readers can choose: the speed of the second car and the moment on the graph
export const FAST_RANGE = { min: 25, max: 35, step: 1 };
const FAST_START = 30;
export const MOMENT_RANGE = { min: 0, max: TIME_SPAN, step: 0.1 };
const MOMENT_START = 2;
// the half length in seconds of the short straight piece at a moment, and the radius in pixels of the dot that marks it
const TANGENT_HALF = 0.4;
const MARK_SIZE = 4;

// the graph of distance: time across from GX0 to GX1, distance up from WY0
const GX0 = 26;
const GX1 = 94;
const GX_PER = (GX1 - GX0) / TIME_SPAN;
const WY0 = 20;
const WY_HEIGHT = 26;
const WY_PER = WY_HEIGHT / WAY_MAX;
// the graph of speed under it
const SY0 = 3;
const SY_HEIGHT = 10;
const SY_PER = SY_HEIGHT / SPEED_MAX;
const gx = (t: number) => GX0 + t * GX_PER;
const wy = (d: number) => WY0 + d * WY_PER;
const sy = (v: number) => SY0 + v * SY_PER;

/** the moment on the graph of a drag at a stage x */
export const momentAt = (x: number) => Math.max(MOMENT_RANGE.min, Math.min(MOMENT_RANGE.max, (x - GX0) / GX_PER));

// the road, one metre a stage unit, and the cars on it
const ROAD_X0 = 30;
const ROAD_X1 = 78;
const ROAD_FAR = 62;
const ROAD_Y = 48;
const ROAD2_Y = 60;
const ROAD_PER_M = (ROAD_X1 - ROAD_X0) / WAY_MAX;
const CAR_W = 6;
const CAR_H = 3;
const CAR_LIFT = 0.8;
const carAt = (d: number) => ROAD_X0 + d * ROAD_PER_M;

// the two dials: the odometer on the left, the speedometer on the right, and the lines of rules on the left
const ODO_X = 4;
const ODO_Y = 64;
const ODO_LABEL_Y = 70;
const DIAL_X = 87;
const DIAL_Y = 54;
const DIAL_R = 8;
const DIAL_MAX = 25;
const NEEDLE_R = 7;
const DIAL: Dial = { x: DIAL_X, y: DIAL_Y, r: DIAL_R, max: DIAL_MAX, needle: NEEDLE_R };
const NUMBER_RISE = 3.3;
const LABEL_RISE = 9;
const DOT_SIDE = 1.8;
const DOT_RISE = 3.2;
const RULE_X = 2;
const RULE_1_Y = 70;
const RULE_2_Y = 64;
// the axis labels: the time label inside the graph, above the axis at its right end, the others left of the axes at their tops
const TIME_LABEL_Y = 16.5;
const TICK_GAP = 2.4;
const SUM_RISE = 4;
const TRUE_DROP = 4.5;
const AXIS_LABEL_GAP = 1.5;
const GUESS_X = 30;
const GUESS_Y = 42;

// the numbers beside the legs of a triangle and the steps of the braking curve, in stage units
const NUM_BELOW = 2.6;
const NUM_SIDE = 1.2;
const NUM_ABOVE = 5.5;

// the timing of a step in seconds from its entry
const BEGIN = 0.5;
const AXES_AT = 0.35;
const AXES_OVER = 0.6;
// a label that stands beside a picture coming into the place of another waits until the other has gone
const LABEL_AT = 0.6;
const LINE_AT = 1;
const POINT_OVER = 0.3;
const MOVE_OVER = 1;
const STRIKE_AT = 2;
const STRIKE_GAP = 0.3;
const CROSS_X = 0.3;
const CROSS_Y = 12;

// the bars of speed on the last steps, and how the distance of the pieces is drawn
const COARSE_PIECE = 1;
const FINE_PIECE = HALF_SECOND;
const BAR_FILL = 0.9;
const NUMBER_LIFT = 2.6;
const NUM_UP = 1.6;
const BAR_ALPHA = 0.55;
const CURVE_N = 80;
const DASH = [4, 3];
const LINE_W = 2;

const BAR_IDS = ["b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7"] as const;
const NUMBER_IDS = ["n0", "n1", "n2", "n3", "n4", "n5", "n6", "n7"] as const;
type BarId = (typeof BAR_IDS)[number];
type NumberId = (typeof NUMBER_IDS)[number];

const brake = (t: number) => distanceAt("brake", START_SPEED, t);
const speed = (t: number) => speedAt("brake", START_SPEED, t);
const brakeCurve: Point[] = Array.from({ length: CURVE_N + 1 }, (_, i): Point => [gx((TIME_SPAN * i) / CURVE_N), wy(brake((TIME_SPAN * i) / CURVE_N))]);
const perSecond = CURVE_N / TIME_SPAN;
/** the share of the braking curve drawn when the car has driven for this many whole seconds */
const drawnBy = (seconds: number) => shareAt(brakeCurve, seconds * perSecond);
/** the step of the braking curve in one second: along at the distance before, then up to the distance after */
const riseOf = (k: number): Point[] => [[gx(k - 1), wy(brake(k - 1))], [gx(k), wy(brake(k - 1))], [gx(k), wy(brake(k))]];
// the broken line of the distance when the speed is taken afresh: from every piece to every half second
const POLY_AT = Array.from({ length: TIME_SPAN / HALF_SECOND + 1 }, (_, i) => i * HALF_SECOND);
const coarseWay: Point[] = POLY_AT.map((t): Point => [gx(t), wy(pieceWay("brake", START_SPEED, COARSE_PIECE, t))]);
const fineWay: Point[] = POLY_AT.map((t): Point => [gx(t), wy(pieceWay("brake", START_SPEED, FINE_PIECE, t))]);
const TRUE_END = brake(TIME_SPAN);

/** the broken line of the pieces, turned part way from the coarse one to the fine one */
const wayOf = (fine: number): Point[] => coarseWay.map((c, i): Point => [lerp(c[0], fineWay[i][0], fine), lerp(c[1], fineWay[i][1], fine)]);
const polyline: CustomItem<"fine"> = {
  kind: "custom",
  props: ["fine"],
  draw: ({ pen, st }: Ctx, p: Record<"fine", number>) => sLine(pen, st, wayOf(p.fine), ONE, LINE_W),
  marks: ({ st }: Ctx, p: Record<"fine", number>) => [{ pts: wayOf(p.fine), r: half(st, LINE_W) }],
};
/** the true curve of the distance, dashed */
const dashedCurve: CustomItem<never> = {
  kind: "custom",
  props: [],
  draw: ({ pen, st }: Ctx) => {
    pen.ctx.setLineDash(DASH);
    sLine(pen, st, brakeCurve, INK, LINE_W);
    pen.ctx.setLineDash([]);
  },
  marks: ({ st }: Ctx) => [{ pts: brakeCurve, r: half(st, LINE_W) }],
};

const meters = (n: number) => L("{{n}} m", { n });
const metresASecond = (n: number) => L("{{n}} m/s", { n });
const seconds = (n: number) => L("{{n}} s", { n });
const rounded = (v: number) => String(Number(v.toFixed(1)));
const ticked = (v: number) => String(Math.round(v));

const items = {
  road: segmentOf(() => MUTED, LINE_W),
  road2: segmentOf(() => MUTED, LINE_W),
  carA: barOf(() => ONE),
  carB: barOf(() => SKY),
  lblCarA: labelOf(() => INK, "center", { of: "carA" }),
  lblCarB: labelOf(() => INK, "center", { of: "carB" }),
  odoLabel: labelOf(() => MUTED, "left"),
  odoNo: numberOf(() => INK, "left", (v: number) => meters(Math.round(v))),
  dial: pathOf(() => MUTED, arcOf(DIAL), 1),
  dialLabel: labelOf(() => MUTED, "center"),
  needle: segmentOf(() => TWO, LINE_W),
  speedNo: numberOf(() => INK, "center", (v: number) => metresASecond(Number(v.toFixed(1)))),
  tie: segmentOf(() => MUTED, 1),

  wayT: scaleOf(() => MUTED, TIME_SPAN),
  wayD: segmentOf(() => MUTED, 1),
  lblWayT: labelOf(() => MUTED, "right"),
  lblWayD: labelOf(() => MUTED, "right"),
  wayTop: numberOf(() => MUTED, "right", ticked),
  wayZero: numberOf(() => MUTED, "right", ticked),
  spdTop: numberOf(() => MUTED, "right", ticked),
  spdZero: numberOf(() => MUTED, "right", ticked),
  wayLine: pathOf(() => ONE, [[gx(0), wy(0)], [gx(TIME_SPAN), wy(START_SPEED * TIME_SPAN)]], LINE_W),
  d1: dotOf(() => ONE),
  d2: dotOf(() => ONE),
  d3: dotOf(() => ONE),
  d4: dotOf(() => ONE),
  dNo1: numberOf(() => INK, "right", meters),
  dNo2: numberOf(() => INK, "right", meters),
  dNo3: numberOf(() => INK, "right", meters),
  dNo4: numberOf(() => INK, "right", meters),
  fastLine: segmentOf(() => SKY, LINE_W),
  legA1: segmentOf(() => INK, 1),
  legA2: segmentOf(() => INK, 1),
  legB1: segmentOf(() => INK, 1),
  legB2: segmentOf(() => INK, 1),
  numA1: numberOf(() => INK, "center", seconds),
  numA2: numberOf(() => INK, "left", meters),
  numB1: numberOf(() => INK, "center", seconds),
  numB2: numberOf(() => INK, "right", meters),
  wayBrake: pathOf(() => ONE, brakeCurve, LINE_W),
  rise1: pathOf(() => INK, riseOf(1), 1),
  rise2: pathOf(() => INK, riseOf(2), 1),
  rise3: pathOf(() => INK, riseOf(3), 1),
  rise4: pathOf(() => INK, riseOf(4), 1),
  riseNo1: numberOf(() => INK, "center", rounded),
  riseNo2: numberOf(() => INK, "center", rounded),
  riseNo3: numberOf(() => INK, "center", rounded),
  riseNo4: numberOf(() => INK, "center", rounded),
  markDot: dotOf(() => INK),
  lblMark: labelOf(() => INK, "center", { of: "markDot", sides: ["right below", "below", "left below"] }),
  tangent: segmentOf(() => INK, LINE_W),
  lblTangent: labelOf(() => INK, "center", { of: "tangent" }),
  rule1: labelOf(() => INK, "left"),
  rule2: labelOf(() => INK, "left"),

  spdT: scaleOf(() => MUTED, TIME_SPAN),
  spdV: segmentOf(() => MUTED, 1),
  lblSpdV: labelOf(() => MUTED, "right"),
  spdLine: pathOf(() => TWO, [[gx(0), sy(START_SPEED)], [gx(TIME_SPAN), sy(0)]], LINE_W),
  spdLeg1: segmentOf(() => INK, 1),
  spdLeg2: segmentOf(() => INK, 1),
  numS1: numberOf(() => INK, "center", seconds),
  numS2: numberOf(() => INK, "left", metresASecond),

  guessLine: segmentOf(() => MUTED, LINE_W),
  lblGuess: labelOf(() => INK, "left"),
  strikeA: segmentOf(() => TWO, LINE_W),
  strikeB: segmentOf(() => TWO, LINE_W),

  ...(Object.fromEntries(BAR_IDS.map((id) => [id, barOf(() => TWO)])) as Record<BarId, BarItem>),
  ...(Object.fromEntries(NUMBER_IDS.map((id) => [id, numberOf(() => INK, "center", rounded)])) as Record<NumberId, NumberItem>),
  poly: polyline,
  trueCurve: dashedCurve,
  sumNo: numberOf(() => ONE, "right", meters),
  trueNo: numberOf(() => INK, "right", meters),
};
type Is = typeof items;

// poses shared by steps
const dialPose = (value: number) => ({
  dial: {},
  dialLabel: { x: DIAL_X, y: DIAL_Y + DIAL_R + LABEL_RISE, text: L("Speedometer") },
  needle: { x0: DIAL_X, y0: DIAL_Y },
  speedNo: { x: DIAL_X, y: DIAL_Y + DIAL_R + NUMBER_RISE, value },
});
const roadPose = { road: { x0: ROAD_X0, y0: ROAD_Y, x1: ROAD_X1, y1: ROAD_Y } };
const carsPose = { carA: { x: carAt(START_SPEED), base: ROAD_Y + CAR_LIFT, height: CAR_H, width: CAR_W }, lblCarA: { text: metresASecond(START_SPEED) } };
const wayTicks = {
  wayTop: { x: gx(0) - TICK_GAP, y: wy(WAY_MAX), value: WAY_MAX },
  wayZero: { x: gx(0) - TICK_GAP, y: WY0, value: 0 },
};
const wayAxes = {
  wayT: { x0: gx(0), y0: WY0, x1: gx(TIME_SPAN), y1: WY0 },
  wayD: { x0: gx(0), y0: WY0, x1: gx(0), y1: wy(WAY_MAX) },
  lblWayT: { x: gx(TIME_SPAN), y: TIME_LABEL_Y, text: L("Time, s") },
  lblWayD: { x: gx(0) - AXIS_LABEL_GAP, y: wy(WAY_MAX / 2), text: L("Distance, m") },
  ...wayTicks,
};
const speedAxes = {
  spdT: { x0: gx(0), y0: SY0, x1: gx(TIME_SPAN), y1: SY0 },
  spdV: { x0: gx(0), y0: SY0, x1: gx(0), y1: sy(SPEED_MAX) },
  lblSpdV: { x: gx(0) - AXIS_LABEL_GAP, y: sy(SPEED_MAX / 2), text: L("Speed, m/s") },
  spdTop: { x: gx(0) - TICK_GAP, y: sy(SPEED_MAX), value: SPEED_MAX },
  spdZero: { x: gx(0) - TICK_GAP, y: SY0, value: 0 },
};
/** the short straight piece at a moment: as steep as the speed, as long as a few tenths of a second; its label stands at its left end, away from the line to the dial */
const tangentOf = (t: number) => ({
  x0: gx(t + TANGENT_HALF),
  y0: wy(brake(t) + speed(t) * TANGENT_HALF),
  x1: gx(t - TANGENT_HALF),
  y1: wy(brake(t) - speed(t) * TANGENT_HALF),
});
const markPose = (t: number) => ({ markDot: { x: gx(t), y: wy(brake(t)), size: MARK_SIZE }, tangent: tangentOf(t) });
const rulePose = { rule1: { x: RULE_X, y: RULE_1_Y, text: L("distance, its derivative: speed") } };
const secondRule = { x: RULE_X, y: RULE_2_Y, text: L("speed, its derivative: acceleration") };
const spdTriangle = {
  spdLeg1: { x0: gx(1), y0: sy(START_SPEED - 5), x1: gx(2), y1: sy(START_SPEED - 5) },
  spdLeg2: { x0: gx(2), y0: sy(START_SPEED - 5), x1: gx(2), y1: sy(START_SPEED - 10) },
  numS1: { x: gx(1.5), y: sy(START_SPEED - 5) + NUM_BELOW, value: 1 },
  numS2: { x: gx(2) + NUM_SIDE, y: sy(START_SPEED - 7.5) + NUM_UP, value: -5 },
};

/** the bars of the speed taken at the start of each piece, with their numbers, for a piece of this many seconds */
function barsPose(piece: number): Partial<Record<BarId, { x: number; base: number; height: number; width: number; alpha: number }>> {
  const count = Math.round(TIME_SPAN / piece);
  return Object.fromEntries(
    BAR_IDS.slice(0, count).map((id, k) => [id, { x: gx((k + HALF_SECOND) * piece), base: SY0, height: speedAt("brake", START_SPEED, k * piece) * SY_PER, width: piece * GX_PER * BAR_FILL, alpha: BAR_ALPHA }]),
  );
}
function numbersPose(piece: number): Partial<Record<NumberId, { x: number; y: number; value: number }>> {
  const count = Math.round(TIME_SPAN / piece);
  return Object.fromEntries(
    NUMBER_IDS.slice(0, count).map((id, k) => {
      const v = speedAt("brake", START_SPEED, k * piece);
      return [id, { x: gx((k + HALF_SECOND) * piece), y: sy(v) + NUMBER_LIFT, value: v }];
    }),
  );
}
const sumPose = (fine: number) => {
  const sum = pieceWay("brake", START_SPEED, fine > 0 ? FINE_PIECE : COARSE_PIECE, TIME_SPAN);
  return { sumNo: { x: gx(TIME_SPAN), y: wy(sum) + SUM_RISE, value: sum } };
};
const truePose = { trueCurve: {}, trueNo: { x: gx(TIME_SPAN), y: wy(TRUE_END) - TRUE_DROP, value: TRUE_END } };

type Appearing = "d1" | "d2" | "d3" | "d4" | "lblWayT" | "lblWayD" | "rise1" | "rise2" | "rise3" | "rise4" | "riseNo1" | "riseNo2" | "riseNo3" | "riseNo4" | "lblMark" | "lblTangent" | "rule2" | "wayTop" | "wayZero" | "dNo1" | "dNo2" | "dNo3" | "dNo4";
const appear = (item: Appearing, at: number): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over: POINT_OVER });

/** the number of a step of the braking curve: above the curve, in the middle of its second */
const riseNoOf = (k: number) => ({ x: gx(k - HALF_SECOND), y: wy(brake(k - HALF_SECOND)) + NUM_ABOVE, value: brake(k) - brake(k - 1), alpha: 0 });

export const scene = defineScene({
  items,
  steps: [
    {
      id: "dials",
      pose: {
        ...roadPose,
        carA: { x: carAt(0), base: ROAD_Y + CAR_LIFT, height: CAR_H, width: CAR_W },
        odoLabel: { x: ODO_X, y: ODO_LABEL_Y, text: L("Odometer") },
        odoNo: { x: ODO_X, y: ODO_Y },
        ...dialPose(START_SPEED),
      },
      cues: [{ at: BEGIN, item: "carA", prop: "x", to: carAt(START_SPEED * TIME_SPAN), over: TIME_SPAN }],
    },
    {
      id: "steady",
      pose: {
        ...dialPose(START_SPEED),
        wayT: { ...wayAxes.wayT, draw: 0 },
        wayD: { ...wayAxes.wayD, draw: 0 },
        lblWayT: { ...wayAxes.lblWayT, alpha: 0 },
        lblWayD: { ...wayAxes.lblWayD, alpha: 0 },
        wayTop: { ...wayTicks.wayTop, alpha: 0 },
        wayZero: { ...wayTicks.wayZero, alpha: 0 },
        wayLine: { draw: 0 },
        d1: { x: gx(1), y: wy(START_SPEED), alpha: 0 },
        d2: { x: gx(2), y: wy(START_SPEED * 2), alpha: 0 },
        d3: { x: gx(3), y: wy(START_SPEED * 3), alpha: 0 },
        d4: { x: gx(4), y: wy(START_SPEED * 4), alpha: 0 },
        dNo1: { x: gx(1) - DOT_SIDE, y: wy(START_SPEED) + DOT_RISE, value: START_SPEED, alpha: 0 },
        dNo2: { x: gx(2) - DOT_SIDE, y: wy(START_SPEED * 2) + DOT_RISE, value: START_SPEED * 2, alpha: 0 },
        dNo3: { x: gx(3) - DOT_SIDE, y: wy(START_SPEED * 3) + DOT_RISE, value: START_SPEED * 3, alpha: 0 },
        dNo4: { x: gx(4) - DOT_SIDE, y: wy(START_SPEED * 4) + DOT_RISE, value: START_SPEED * 4, alpha: 0 },
      },
      cues: [
        { at: AXES_AT, item: "wayT", prop: "draw", to: 1, over: AXES_OVER },
        { at: AXES_AT, item: "wayD", prop: "draw", to: 1, over: AXES_OVER },
        appear("lblWayT", AXES_AT + AXES_OVER),
        appear("lblWayD", AXES_AT + AXES_OVER),
        appear("wayTop", AXES_AT + AXES_OVER),
        appear("wayZero", AXES_AT + AXES_OVER),
        { at: LINE_AT, item: "wayLine", prop: "draw", to: 1, over: TIME_SPAN },
        appear("d1", LINE_AT + 1),
        appear("d2", LINE_AT + 2),
        appear("d3", LINE_AT + 3),
        appear("d4", LINE_AT + 4),
        appear("dNo1", LINE_AT + 1),
        appear("dNo2", LINE_AT + 2),
        appear("dNo3", LINE_AT + 3),
        appear("dNo4", LINE_AT + 4),
      ],
    },
    {
      id: "steep",
      pose: {
        ...dialPose(START_SPEED),
        ...wayAxes,
        wayLine: {},
        ...roadPose,
        road2: { x0: ROAD_X0, y0: ROAD2_Y, x1: ROAD_FAR, y1: ROAD2_Y },
        ...carsPose,
        legA1: { x0: gx(2), y0: wy(START_SPEED * 2), x1: gx(3), y1: wy(START_SPEED * 2) },
        legA2: { x0: gx(3), y0: wy(START_SPEED * 2), x1: gx(3), y1: wy(START_SPEED * 3) },
        numA1: { x: gx(2.5), y: wy(START_SPEED * 2) - NUM_BELOW, value: 1 },
        numA2: { x: gx(3) + NUM_SIDE, y: wy(START_SPEED * 2.5), value: START_SPEED },      },
      acts: ["fast"],
    },
    {
      id: "brake",
      pose: {
        ...dialPose(START_SPEED),
        ...wayAxes,
        wayBrake: { draw: 0 },
        rise1: { alpha: 0 },
        rise2: { alpha: 0 },
        rise3: { alpha: 0 },
        rise4: { alpha: 0 },
        riseNo1: riseNoOf(1),
        riseNo2: riseNoOf(2),
        riseNo3: riseNoOf(3),
        riseNo4: riseNoOf(4),
      },
      cues: [
        { at: BEGIN, item: "speedNo", prop: "value", to: 0, over: TIME_SPAN },
        { at: BEGIN, item: "wayBrake", prop: "draw", to: drawnBy(1), over: MOVE_OVER },
        { at: BEGIN + 1, item: "wayBrake", prop: "draw", to: drawnBy(2), over: MOVE_OVER },
        { at: BEGIN + 2, item: "wayBrake", prop: "draw", to: drawnBy(3), over: MOVE_OVER },
        { at: BEGIN + 3, item: "wayBrake", prop: "draw", to: drawnBy(4), over: MOVE_OVER },
        appear("rise1", BEGIN + 1),
        appear("rise2", BEGIN + 2),
        appear("rise3", BEGIN + 3),
        appear("rise4", BEGIN + 4),
        appear("riseNo1", BEGIN + 1),
        appear("riseNo2", BEGIN + 2),
        appear("riseNo3", BEGIN + 3),
        appear("riseNo4", BEGIN + 4),
      ],
    },
    {
      id: "moment",
      pose: {
        ...dialPose(speed(MOMENT_START)),
        ...wayAxes,
        wayBrake: {},
        lblMark: { text: L("Now"), alpha: 0 },
        lblTangent: { text: L("Steepness"), alpha: 0 },
        tie: {},
      },
      cues: [appear("lblMark", LABEL_AT), appear("lblTangent", LABEL_AT)],
      acts: ["moment"],
    },
    {
      id: "term",
      pose: {
        ...dialPose(speed(MOMENT_START)),
        ...wayAxes,
        wayBrake: {},
        ...markPose(MOMENT_START),
        lblMark: { text: L("Now") },
        lblTangent: { text: L("Derivative") },
        tie: {},
        ...rulePose,
      },
    },
    {
      id: "second",
      pose: {
        ...wayAxes,
        wayBrake: {},
        ...speedAxes,
        spdLine: { draw: 0 },
        ...spdTriangle,
        ...rulePose,
        rule2: { ...secondRule, alpha: 0 },
      },
      cues: [{ at: BEGIN, item: "spdLine", prop: "draw", to: 1, over: MOVE_OVER }, appear("rule2", LABEL_AT)],
    },
    {
      id: "reverse",
      pose: {
        ...wayAxes,
        ...speedAxes,
        spdLine: {},
        guessLine: { x0: gx(0), y0: wy(0), x1: gx(TIME_SPAN), y1: wy(START_SPEED * TIME_SPAN), draw: 0 },
        lblGuess: { x: GUESS_X, y: GUESS_Y, text: "20 × 4 = 80" },
        strikeA: { x0: gx(TIME_SPAN / 2 - CROSS_X), y0: wy(START_SPEED * 2 - CROSS_Y), x1: gx(TIME_SPAN / 2 + CROSS_X), y1: wy(START_SPEED * 2 + CROSS_Y), draw: 0 },
        strikeB: { x0: gx(TIME_SPAN / 2 - CROSS_X), y0: wy(START_SPEED * 2 + CROSS_Y), x1: gx(TIME_SPAN / 2 + CROSS_X), y1: wy(START_SPEED * 2 - CROSS_Y), draw: 0 },
      },
      cues: [
        { at: BEGIN, item: "guessLine", prop: "draw", to: 1, over: MOVE_OVER },
        { at: STRIKE_AT, item: "strikeA", prop: "draw", to: 1, over: POINT_OVER },
        { at: STRIKE_AT + STRIKE_GAP, item: "strikeB", prop: "draw", to: 1, over: POINT_OVER },
      ],
    },
    {
      id: "pieces",
      pose: {
        ...wayAxes,
        ...speedAxes,
        ...truePose,
      },
      acts: ["pieces"],
    },
    {
      id: "next",
      pose: {
        ...wayAxes,
        ...truePose,
        poly: { fine: 1 },
      },
    },
  ],
  acts: {
    fast: {
      start: FAST_START,
      pose: (v: number) => ({
        carB: { x: carAt(v), base: ROAD2_Y + CAR_LIFT, height: CAR_H, width: CAR_W },
        lblCarB: { text: metresASecond(v) },
        fastLine: { x0: gx(0), y0: wy(0), x1: gx(WAY_MAX / v), y1: wy(WAY_MAX) },
        legB1: { x0: gx(1), y0: wy(v * 2), x1: gx(2), y1: wy(v * 2) },
        legB2: { x0: gx(1), y0: wy(v), x1: gx(1), y1: wy(v * 2) },
        numB1: { x: gx(1 + HALF_SECOND), y: wy(v * 2) + NUM_BELOW, value: 1 },
        numB2: { x: gx(1) - NUM_SIDE, y: wy(v * (1 + HALF_SECOND)), value: v },
      }),
    },
    moment: {
      start: MOMENT_START,
      pose: (t: number) => ({ ...markPose(t), speedNo: { value: speed(t) } }),
    },
    pieces: {
      start: 0,
      pose: (fine: number) => {
        const piece = fine > 0 ? FINE_PIECE : COARSE_PIECE;
        return { ...barsPose(piece), ...numbersPose(piece), poly: { fine }, ...sumPose(fine) };
      },
    },
  },
  links: [
    { item: "odoNo", prop: "value", of: (read) => (read.value("carA", "x") - ROAD_X0) / ROAD_PER_M },
    { item: "needle", prop: "x1", of: (read) => needleTip(DIAL, read.value("speedNo", "value"))[0] },
    { item: "needle", prop: "y1", of: (read) => needleTip(DIAL, read.value("speedNo", "value"))[1] },
    { item: "tie", prop: "x0", of: (read) => read.value("needle", "x1") },
    { item: "tie", prop: "y0", of: (read) => read.value("needle", "y1") },
    { item: "tie", prop: "x1", of: (read) => read.value("markDot", "x") },
    { item: "tie", prop: "y1", of: (read) => read.value("markDot", "y") },
  ],
});
