import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { arcOf, needleTip } from "@/scenes/chaos/dial";
import { NARROW_STAGE, isNarrow, lerp, sLine } from "@/scenes/kit";
import type { Stage, StageSize } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, labelOf, numberOf, segmentOf, scaleOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { BarItem, Ctx, Cue, CustomItem, NumberItem, Pose, Read } from "@/scenes/stage/types";
import { distanceAt, pieceWay, speedAt } from "@/systems/motion";

// the car of the story: braking from this speed, in metres a second, over this many seconds
const START_SPEED = 20;
const TIME_SPAN = 4;
const WAY_MAX = 80;
const SPEED_MAX = 20;
const HALF_SECOND = 0.5;
// one metre a second in kilometres an hour
const KMH = 3.6;

// what the readers can choose: the speed of the second car and the moment on the graph
export const FAST_RANGE = { min: 25, max: 35, step: 1 };
const FAST_START = 30;
export const MOMENT_RANGE = { min: 0, max: TIME_SPAN, step: 0.1 };
const MOMENT_START = 2;
// the half length in seconds of the short straight piece at a moment, and the radius in pixels of the dot that marks it
const TANGENT_HALF = 0.4;
const MARK_SIZE = 4;

// the wide stage is wider than the default one, so the picture fills the canvas of a computer
const WIDE_STAGE: StageSize = { w: 130, h: 75 };

// the places of everything on one stage, in stage units; the wide stage and the narrow one of a phone differ
type Spot = { x: number; y: number };
type DialGeo = {
  // the centre, the radius of the arc, the length of the needle, and how far the numbers of the scales stand outside and inside the arc
  x: number;
  y: number;
  r: number;
  needle: number;
  out: number;
  inn: number;
  // how far under the centre the readout stands, and where the label stands from the centre
  readout: number;
  labelDx: number;
  labelDy: number;
};
type Geo = {
  // the horizontal range of the graphs
  gx0: number;
  gx1: number;
  // the graph of distance: its bottom and height; the graph of speed under it
  wy0: number;
  wyH: number;
  sy0: number;
  syH: number;
  // the numbers of the time axis stand this far under it; the numbers of the vertical axis this far left of it; the label of the time axis stands at labelX
  tickY: number;
  speedTickY: number;
  tickX: number;
  labelX: number;
  // the title of the distance graph stands this far over its top, the title of the speed graph this far under its top
  titleRise: number;
  titleDrop: number;
  // gaps of numbers from the lines they belong to: under a line, beside a line, over a line, and a little up
  below: number;
  side: number;
  above: number;
  up: number;
  // the row of the added distances, and the label over it, below the top of the graph; the left of that label; the row of speeds under the axis
  riseDrop: number;
  riseEnd: number;
  riseX: number;
  speedDrop: number;
  // the bar numbers over their bars, the sums over the end of the broken line, the true distance under its end, the wrong guess over its line
  lift: number;
  sumRise: number;
  sumStack: number;
  trueDrop: number;
  guessDrop: number;
  dial: DialGeo;
  // the roads of the cars, the road at the start, and the metres a stage unit stands for; the odometer
  roadX0: number;
  roadPerM: number;
  homeY: number;
  // the two roads of the cars of the step with the slider, beside the dial
  steepX0: number;
  steepPerM: number;
  steepRoadY: number;
  steepRoad2Y: number;
  odoLabelY: number;
  odoNoY: number;
  // the lines of rules
  // the two rules, under the graphs; the odometer stands at odoX
  rule1: Spot;
  rule2: Spot;
  odoX: number;
};
const WIDE_GEO: Geo = {
  gx0: 14,
  gx1: 98,
  wy0: 42,
  wyH: 24,
  sy0: 13.5,
  syH: 13,
  tickY: 5.2,
  speedTickY: 3.6,
  tickX: 2,
  labelX: 1.5,
  titleRise: 5.5,
  titleDrop: 2.4,
  below: 3.2,
  side: 1,
  above: 3.6,
  up: 1.6,
  riseDrop: 8.5,
  riseEnd: 98,
  riseX: 5,
  speedDrop: 10,
  lift: 3,
  sumRise: 3.2,
  sumStack: 4,
  trueDrop: 3.6,
  guessDrop: 4,
  dial: { x: 28, y: 10, r: 12, needle: 3.6, out: 5.2, inn: 5, readout: 5.5, labelDx: 27, labelDy: 3 },
  roadX0: 12,
  roadPerM: 1.05,
  homeY: 62,
  steepX0: 66,
  steepPerM: 0.7,
  steepRoadY: 22,
  steepRoad2Y: 8,
  odoLabelY: 46,
  odoNoY: 40,
  rule1: { x: 53, y: 4.5 },
  rule2: { x: 2, y: 4.5 },
  odoX: 102,
};
const NARROW_GEO: Geo = {
  gx0: 14,
  gx1: 96,
  wy0: 64,
  wyH: 26,
  sy0: 26.5,
  syH: 17,
  tickY: 7,
  speedTickY: 5,
  tickX: 2.4,
  labelX: 1.5,
  titleRise: 7,
  titleDrop: 1.4,
  below: 4.6,
  side: 1.5,
  above: 5,
  up: 3,
  riseDrop: 9.6,
  riseEnd: 99,
  riseX: 5.8,
  speedDrop: 14,
  lift: 4.4,
  sumRise: 4.5,
  sumStack: 6,
  trueDrop: 5,
  guessDrop: 6,
  dial: { x: 30, y: 20, r: 17, needle: 4.5, out: 7, inn: 5.6, readout: 8, labelDx: 36, labelDy: 4 },
  roadX0: 8,
  roadPerM: 1.05,
  homeY: 86,
  steepX0: 58,
  steepPerM: 0.5,
  steepRoadY: 38,
  steepRoad2Y: 5,
  odoLabelY: 68,
  odoNoY: 61,
  rule1: { x: 2, y: 4.5 },
  rule2: { x: 2, y: 14.5 },
  odoX: 4,
};
const geoOf = (width: number): Geo => (isNarrow(width) ? NARROW_GEO : WIDE_GEO);

/** the moment on the graph of a drag at a stage x, on the stage of a canvas this many pixels wide */
export const momentAt = (x: number, width: number) => {
  const g = geoOf(width);
  return Math.max(MOMENT_RANGE.min, Math.min(MOMENT_RANGE.max, ((x - g.gx0) * TIME_SPAN) / (g.gx1 - g.gx0)));
};

// the road, the cars and the speedometer
const ROAD_FAR_M = 55;
const CAR_W = 6;
const CAR_H = 3;
const CAR_LIFT = 0.8;
const DIAL_MAX = 25;
// the scale marks of the speedometer every this many metres a second, the length of a mark outside the arc, and the speeds that carry numbers
const SCALE_STEP = 5;
const TICK_LEN = 1.6;
const MARK_A = 10;
const MARK_B = 20;
const DIAL_TICKS = Array.from({ length: DIAL_MAX / SCALE_STEP + 1 }, (_, i) => i * SCALE_STEP);

// the third and fourth second of the graphs, and the middle of the fall of the speed
const SEC3 = 3;
const SEC4 = 4;
const DROP = 5;

// the cross over the wrong guess
const CROSS_X = 0.3;
const CROSS_Y = 12;

// the timing of a step in seconds from its entry
const BEGIN = 0.5;
const AXES_AT = 0.35;
const AXES_OVER = 0.6;
// a label that stands beside a picture coming into the place of another waits until the other has gone
const LABEL_AT = 0.6;
// the numbers over the bars wait until the bars have taken their places
const NUMBERS_AT = 0.9;
const LINE_AT = 1;
const POINT_OVER = 0.3;
const MOVE_OVER = 1;
const STRIKE_AT = 2;
const STRIKE_GAP = 0.3;

// the bars of speed on the last steps, and how the distance of the pieces is drawn
const COARSE_PIECE = 1;
const FINE_PIECE = HALF_SECOND;
const BAR_FILL = 0.9;
const BAR_ALPHA = 0.55;
const CURVE_N = 80;
const DASH = [4, 3];
const LINE_W = 2;
const WHOLE = 1;

const BAR_IDS = ["b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7"] as const;
const NUMBER_IDS = ["n0", "n1", "n2", "n3", "n4", "n5", "n6", "n7"] as const;
type BarId = (typeof BAR_IDS)[number];
type NumberId = (typeof NUMBER_IDS)[number];

const brake = (t: number) => distanceAt("brake", START_SPEED, t);
const speed = (t: number) => speedAt("brake", START_SPEED, t);
const TRUE_END = brake(TIME_SPAN);
// the broken line of the distance when the speed is taken afresh: from every piece to every half second
const POLY_AT = Array.from({ length: TIME_SPAN / HALF_SECOND + 1 }, (_, i) => i * HALF_SECOND);

/** where everything stands on one stage: the graphs and the roads */
function shapeOf(g: Geo) {
  const per = (g.gx1 - g.gx0) / TIME_SPAN;
  const gx = (t: number) => g.gx0 + t * per;
  const syPer = g.syH / SPEED_MAX;
  const wy = (d: number) => g.wy0 + (d * g.wyH) / WAY_MAX;
  const sy = (v: number) => g.sy0 + v * syPer;
  return {
    g,
    per,
    gx,
    wy,
    sy,
    syPer,
    carAt: (d: number) => g.roadX0 + d * g.roadPerM,
    roadEnd: g.roadX0 + WAY_MAX * g.roadPerM,
    steepAt: (d: number) => g.steepX0 + d * g.steepPerM,
    steepEnd: g.steepX0 + WAY_MAX * g.steepPerM,
    steepFar: g.steepX0 + ROAD_FAR_M * g.steepPerM,
    brakeAt: (t: number): Point => [gx(t), wy(brake(t))],
  };
}
type Shape = ReturnType<typeof shapeOf>;
const WIDE = shapeOf(WIDE_GEO);
const NARROW = shapeOf(NARROW_GEO);
/** the shape of the stage a custom item is drawn on */
const shapeFor = (st: Stage): Shape => (st.h === NARROW_STAGE.h ? NARROW : WIDE);

/** the braking curve of the distance up to this moment */
const curveTo = (s: Shape, upTo: number): Point[] => {
  const n = Math.max(1, Math.ceil((CURVE_N * upTo) / TIME_SPAN));
  return Array.from({ length: n + 1 }, (_, i): Point => s.brakeAt((upTo * i) / n));
};
/** the step of the braking curve in one second: along at the distance before, then up to the distance after */
const riseOf = (s: Shape, k: number): Point[] => [[s.gx(k - 1), s.wy(brake(k - 1))], [s.gx(k), s.wy(brake(k - 1))], [s.gx(k), s.wy(brake(k))]];
const coarseWay = (s: Shape): Point[] => POLY_AT.map((t): Point => [s.gx(t), s.wy(pieceWay("brake", START_SPEED, COARSE_PIECE, t))]);
const fineWay = (s: Shape): Point[] => POLY_AT.map((t): Point => [s.gx(t), s.wy(pieceWay("brake", START_SPEED, FINE_PIECE, t))]);
/** the broken line of the pieces, turned part way from the coarse one to the fine one */
const wayOf = (s: Shape, fine: number): Point[] => {
  const to = fineWay(s);
  return coarseWay(s).map((c, i): Point => [lerp(c[0], to[i][0], fine), lerp(c[1], to[i][1], fine)]);
};

/** the braking curve, drawn up to a moment */
const brakeLine: CustomItem<"upTo"> = {
  kind: "custom",
  props: ["upTo"],
  draw: ({ pen, st }: Ctx, p: Record<"upTo", number>) => {
    if (p.upTo > 0) sLine(pen, st, curveTo(shapeFor(st), p.upTo), ONE, LINE_W);
  },
  marks: ({ st }: Ctx, p: Record<"upTo", number>) => (p.upTo > 0 ? [{ pts: curveTo(shapeFor(st), p.upTo), r: half(st, LINE_W) }] : []),
};
/** the step of the braking curve in the second number k */
const stepItem = (k: number): CustomItem<never> => ({
  kind: "custom",
  props: [],
  draw: ({ pen, st }: Ctx) => sLine(pen, st, riseOf(shapeFor(st), k), INK, 1),
  marks: ({ st }: Ctx) => [{ pts: riseOf(shapeFor(st), k), r: half(st, 1) }],
});
const polyline: CustomItem<"fine"> = {
  kind: "custom",
  props: ["fine"],
  draw: ({ pen, st }: Ctx, p: Record<"fine", number>) => sLine(pen, st, wayOf(shapeFor(st), p.fine), ONE, LINE_W),
  marks: ({ st }: Ctx, p: Record<"fine", number>) => [{ pts: wayOf(shapeFor(st), p.fine), r: half(st, LINE_W) }],
};
/** the true curve of the distance, dashed */
const dashedCurve: CustomItem<never> = {
  kind: "custom",
  props: [],
  draw: ({ pen, st }: Ctx) => {
    pen.ctx.setLineDash(DASH);
    sLine(pen, st, curveTo(shapeFor(st), TIME_SPAN), INK, LINE_W);
    pen.ctx.setLineDash([]);
  },
  marks: ({ st }: Ctx) => [{ pts: curveTo(shapeFor(st), TIME_SPAN), r: half(st, LINE_W) }],
};

/** the point of the dial at a radius from its centre, where the speed v stands on the scale */
const onDial = (d: DialGeo, radius: number, v: number): Point => {
  const angle = Math.PI * (1 - v / DIAL_MAX);
  return [d.x + radius * Math.cos(angle), d.y + radius * Math.sin(angle)];
};
/** the arc of the dial and a mark of the scale at every step of speed */
const dialLines = (st: Stage, x: number, y: number): Point[][] => {
  const d = { ...shapeFor(st).g.dial, x, y };
  return [arcOf({ x, y, r: d.r, max: DIAL_MAX, needle: d.needle }), ...DIAL_TICKS.map((v) => [onDial(d, d.r, v), onDial(d, d.r + TICK_LEN, v)])];
};
/** the dial: a half circle with marks, drawn round the centre the pose gives; its length is the length of the needle */
const dialItem: CustomItem<"x" | "y" | "len"> = {
  kind: "custom",
  props: ["x", "y", "len"],
  draw: ({ pen, st }: Ctx, p: Record<"x" | "y" | "len", number>) => dialLines(st, p.x, p.y).forEach((pts) => sLine(pen, st, pts, MUTED, 1)),
  marks: ({ st }: Ctx, p: Record<"x" | "y" | "len", number>) => dialLines(st, p.x, p.y).map((pts) => ({ pts, r: half(st, 1) })),
};

const meters = (n: number) => L("{{n}} m", { n });
const metresASecond = (n: number) => L("{{n}} m/s", { n });
const kmAnHour = (n: number) => L("{{n}} km/h", { n });
const seconds = (n: number) => L("{{n}} s", { n });
const rounded = (v: number) => String(Number(v.toFixed(1)));
const ticked = (v: number) => String(Math.round(v));
/** the speed on both scales of the speedometer */
const bothScales = (v: number) => `${metresASecond(Number(v.toFixed(1)))} = ${kmAnHour(Math.round(v * KMH))}`;

const items = {
  road: segmentOf(() => MUTED, LINE_W),
  road2: segmentOf(() => MUTED, LINE_W),
  carA: barOf(() => ONE),
  carB: barOf(() => SKY),
  lblCarA: labelOf(() => INK, "center", { of: "carA" }),
  lblCarB: labelOf(() => INK, "center", { of: "carB" }),
  odoLabel: numberOf(() => MUTED, "left", () => L("Odometer")),
  odoNo: numberOf(() => INK, "left", (v: number) => meters(Math.round(v))),
  dial: dialItem,
  dialM0: numberOf(() => MUTED, "center", ticked),
  dialM10: numberOf(() => MUTED, "center", ticked),
  dialM20: numberOf(() => MUTED, "center", ticked),
  dialK36: numberOf(() => MUTED, "center", ticked),
  dialK72: numberOf(() => MUTED, "center", ticked),
  dialLabel: numberOf(() => MUTED, "center", () => L("Speedometer")),
  needle: segmentOf(() => TWO, LINE_W),
  speedNo: numberOf(() => INK, "center", bothScales),
  tie: segmentOf(() => MUTED, 1),

  wayT: scaleOf(() => MUTED, TIME_SPAN),
  wayD: segmentOf(() => MUTED, 1),
  lblWayT: labelOf(() => MUTED, "left"),
  lblWayD: labelOf(() => MUTED, "left"),
  wayTop: numberOf(() => MUTED, "right", ticked),
  wayZero: numberOf(() => MUTED, "right", ticked),
  wt1: numberOf(() => MUTED, "center", ticked),
  wt2: numberOf(() => MUTED, "center", ticked),
  wt3: numberOf(() => MUTED, "center", ticked),
  wt4: numberOf(() => MUTED, "center", ticked),
  spdTop: numberOf(() => MUTED, "right", ticked),
  spdZero: numberOf(() => MUTED, "right", ticked),
  st1: numberOf(() => MUTED, "center", ticked),
  st2: numberOf(() => MUTED, "center", ticked),
  st3: numberOf(() => MUTED, "center", ticked),
  st4: numberOf(() => MUTED, "center", ticked),
  wayLine: segmentOf(() => ONE, LINE_W),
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
  wayBrake: brakeLine,
  rise1: stepItem(1),
  rise2: stepItem(2),
  rise3: stepItem(3),
  rise4: stepItem(4),
  riseNo1: numberOf(() => INK, "center", (v: number) => `+${meters(Number(rounded(v)))}`),
  riseNo2: numberOf(() => INK, "center", (v: number) => `+${meters(Number(rounded(v)))}`),
  riseNo3: numberOf(() => INK, "center", (v: number) => `+${meters(Number(rounded(v)))}`),
  riseNo4: numberOf(() => INK, "center", (v: number) => `+${meters(Number(rounded(v)))}`),
  spNo1: numberOf(() => TWO, "center", metresASecond),
  spNo2: numberOf(() => TWO, "center", metresASecond),
  spNo3: numberOf(() => TWO, "center", metresASecond),
  spNo4: numberOf(() => TWO, "center", metresASecond),
  lblRise: labelOf(() => INK, "right"),
  markDot: dotOf(() => INK),
  lblMark: labelOf(() => INK, "center", { of: "markDot", sides: ["right below", "below", "left below"] }),
  tangent: segmentOf(() => INK, LINE_W),
  lblTangent: labelOf(() => INK, "center", { of: "tangent" }),
  rule1: numberOf(() => INK, "left", () => L("distance, its derivative: speed")),
  rule2: numberOf(() => INK, "left", () => L("speed, its derivative: acceleration")),

  spdT: scaleOf(() => MUTED, TIME_SPAN),
  spdV: segmentOf(() => MUTED, 1),
  lblSpdV: labelOf(() => MUTED, "right"),
  spdLine: segmentOf(() => TWO, LINE_W),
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
  coarseNo: numberOf(() => ONE, "right", meters),
  trueNo: numberOf(() => INK, "right", meters),
};
type Is = typeof items;
type Appearing =
  | "d1" | "d2" | "d3" | "d4" | "dNo1" | "dNo2" | "dNo3" | "dNo4"
  | "lblWayT" | "lblWayD" | "wayTop" | "wayZero" | "wt1" | "wt2" | "wt3" | "wt4"
  | "rise1" | "rise2" | "rise3" | "rise4" | "riseNo1" | "riseNo2" | "riseNo3" | "riseNo4" | "spNo1" | "spNo2" | "spNo3" | "spNo4" | "lblRise"
  | "lblMark" | "lblTangent" | "rule2" | "lblCarA" | "lblCarB" | "odoLabel" | "odoNo" | "tie" | "n0" | "n1" | "n2" | "n3";
// the union of the names is longer than the compiler tells apart by name, so the cue is typed here
const appear = (item: Appearing, at: number) => ({ at, item, prop: "alpha", to: 1, over: POINT_OVER }) as Cue<Is>;

// the cues of the steps that do not depend on the stage
const AXES_DONE = AXES_AT + AXES_OVER;
const STEADY_CUES: Cue<Is>[] = [
  { at: AXES_AT, item: "wayT", prop: "draw", to: 1, over: AXES_OVER },
  { at: AXES_AT, item: "wayD", prop: "draw", to: 1, over: AXES_OVER },
  appear("lblWayT", AXES_DONE),
  appear("lblWayD", AXES_DONE),
  appear("wayTop", AXES_DONE),
  appear("wayZero", AXES_DONE),
  appear("wt1", AXES_DONE),
  appear("wt2", AXES_DONE),
  appear("wt3", AXES_DONE),
  appear("wt4", AXES_DONE),
  { at: LINE_AT, item: "wayLine", prop: "draw", to: 1, over: TIME_SPAN },
  appear("d1", LINE_AT + 1),
  appear("d2", LINE_AT + 2),
  appear("d3", LINE_AT + SEC3),
  appear("d4", LINE_AT + SEC4),
  appear("dNo1", LINE_AT + 1),
  appear("dNo2", LINE_AT + 2),
  appear("dNo3", LINE_AT + SEC3),
  appear("dNo4", LINE_AT + SEC4),
];
const BRAKE_CUES: Cue<Is>[] = [
  { at: BEGIN, item: "speedNo", prop: "value", to: 0, over: TIME_SPAN },
  { at: BEGIN, item: "wayBrake", prop: "upTo", to: 1, over: MOVE_OVER },
  { at: BEGIN + 1, item: "wayBrake", prop: "upTo", to: 2, over: MOVE_OVER },
  { at: BEGIN + 2, item: "wayBrake", prop: "upTo", to: SEC3, over: MOVE_OVER },
  { at: BEGIN + SEC3, item: "wayBrake", prop: "upTo", to: TIME_SPAN, over: MOVE_OVER },
  appear("lblRise", BEGIN + 1),
  appear("rise1", BEGIN + 1),
  appear("rise2", BEGIN + 2),
  appear("rise3", BEGIN + SEC3),
  appear("rise4", BEGIN + SEC4),
  appear("riseNo1", BEGIN + 1),
  appear("riseNo2", BEGIN + 2),
  appear("riseNo3", BEGIN + SEC3),
  appear("riseNo4", BEGIN + SEC4),
  appear("spNo1", BEGIN + 1),
  appear("spNo2", BEGIN + 2),
  appear("spNo3", BEGIN + SEC3),
  appear("spNo4", BEGIN + SEC4),
];

/** the tip of the needle of the speedometer, from where the needle stands and the speed it shows */
const tipOf = (read: Read<Is>): Point =>
  needleTip({ x: read.value("needle", "x0"), y: read.value("needle", "y0"), r: 0, max: DIAL_MAX, needle: read.value("dial", "len") }, read.value("speedNo", "value"));

// the poses of the steps, for one stage
/** the numbers of the two scales of the dial: metres a second outside the arc, kilometres an hour inside it */
const dialNumbers = (d: DialGeo): Pose<Is> => {
  const outer = (v: number) => ({ x: onDial(d, d.r + d.out, v)[0], y: onDial(d, d.r + d.out, v)[1], value: v });
  const inner = (v: number) => ({ x: onDial(d, d.r - d.inn, v)[0], y: onDial(d, d.r - d.inn, v)[1], value: v * KMH });
  return { dialM0: outer(0), dialM10: outer(MARK_A), dialM20: outer(MARK_B), dialK36: inner(MARK_A), dialK72: inner(MARK_B) };
};
const dialPose = (s: Shape, value: number): Pose<Is> => {
  const d = s.g.dial;
  return {
    dial: { x: d.x, y: d.y, len: d.needle },
    dialLabel: { x: d.x + d.labelDx, y: d.y + d.labelDy },
    needle: { x0: d.x, y0: d.y },
    speedNo: { x: d.x, y: d.y - d.readout, value },
    ...dialNumbers(d),
  };
};
const roadPose = (s: Shape, y: number): Pose<Is> => ({ road: { x0: s.g.roadX0, y0: y, x1: s.roadEnd, y1: y } });
const carAPose = (s: Shape, y: number, at: number): Pose<Is> => ({ carA: { x: s.carAt(at), base: y + CAR_LIFT, height: CAR_H, width: CAR_W } });
const wayEnds = (s: Shape, alpha: number): Pose<Is> => ({
  wayTop: { x: s.g.gx0 - s.g.tickX, y: s.wy(WAY_MAX), value: WAY_MAX, alpha },
  wayZero: { x: s.g.gx0 - s.g.tickX, y: s.g.wy0, value: 0, alpha },
});
const wayTimes = (s: Shape, alpha: number): Pose<Is> => {
  const at = (k: number) => ({ x: s.gx(k), y: s.g.wy0 - s.g.tickY, value: k, alpha });
  return { wt1: at(1), wt2: at(2), wt3: at(SEC3), wt4: at(SEC4) };
};
const speedTimes = (s: Shape): Pose<Is> => {
  const at = (k: number) => ({ x: s.gx(k), y: s.g.sy0 - s.g.speedTickY, value: k });
  return { st1: at(1), st2: at(2), st3: at(SEC3), st4: at(SEC4) };
};
/** the axes of the graph of distance; shown at 0 they are drawn in by cues */
const wayAxes = (s: Shape, shown = 1): Pose<Is> => ({
  wayT: { x0: s.g.gx0, y0: s.g.wy0, x1: s.g.gx1, y1: s.g.wy0, draw: shown },
  wayD: { x0: s.g.gx0, y0: s.g.wy0, x1: s.g.gx0, y1: s.wy(WAY_MAX), draw: shown },
  lblWayT: { x: s.g.labelX, y: s.g.wy0 - s.g.tickY, text: L("Time, s"), alpha: shown },
  lblWayD: { x: s.g.labelX, y: s.wy(WAY_MAX) + s.g.titleRise, text: L("Distance, m"), alpha: shown },
  ...wayEnds(s, shown),
  ...wayTimes(s, shown),
});
const speedAxes = (s: Shape): Pose<Is> => ({
  spdT: { x0: s.g.gx0, y0: s.g.sy0, x1: s.g.gx1, y1: s.g.sy0 },
  spdV: { x0: s.g.gx0, y0: s.g.sy0, x1: s.g.gx0, y1: s.sy(SPEED_MAX) },
  lblSpdV: { x: s.g.gx1, y: s.sy(SPEED_MAX) - s.g.titleDrop, text: L("Speed, m/s") },
  spdTop: { x: s.g.gx0 - s.g.tickX, y: s.sy(SPEED_MAX), value: SPEED_MAX },
  spdZero: { x: s.g.gx0 - s.g.tickX, y: s.g.sy0, value: 0 },
  ...speedTimes(s),
});
const wayLinePose = (s: Shape, draw: number): Pose<Is> => ({ wayLine: { x0: s.g.gx0, y0: s.wy(0), x1: s.g.gx1, y1: s.wy(START_SPEED * TIME_SPAN), draw } });
const speedLinePose = (s: Shape, draw: number): Pose<Is> => ({ spdLine: { x0: s.g.gx0, y0: s.sy(START_SPEED), x1: s.g.gx1, y1: s.sy(0), draw } });
const fullBrake = { upTo: TIME_SPAN };
/** the short straight piece at a moment: as steep as the speed, as long as a few tenths of a second; its label stands at its left end, away from the line to the dial */
const markPose = (s: Shape, t: number): Pose<Is> => ({
  markDot: { x: s.gx(t), y: s.wy(brake(t)), size: MARK_SIZE },
  tangent: {
    x0: s.gx(t + TANGENT_HALF),
    y0: s.wy(brake(t) + speed(t) * TANGENT_HALF),
    x1: s.gx(t - TANGENT_HALF),
    y1: s.wy(brake(t) - speed(t) * TANGENT_HALF),
  },
});
const rulePose = (at: Spot): Pose<Is> => ({ rule1: { ...at } });
/** the triangle on the line of speed: one second along, five metres a second down, from the second second to the third */
const spdTriangle = (s: Shape): Pose<Is> => {
  const from = s.sy(speed(2));
  const to = s.sy(speed(SEC3));
  return {
    spdLeg1: { x0: s.gx(2), y0: from, x1: s.gx(SEC3), y1: from },
    spdLeg2: { x0: s.gx(SEC3), y0: from, x1: s.gx(SEC3), y1: to },
    numS1: { x: s.gx(2 + HALF_SECOND), y: from + s.g.below, value: 1 },
    numS2: { x: s.gx(SEC3) + s.g.side, y: (from + to) / 2 + s.g.up, value: -DROP },
  };
};
/** the number of a step of the braking curve: in a row over the graph, in the middle of its second */
const riseNoOf = (s: Shape, k: number) => ({ x: s.gx(k - HALF_SECOND), y: s.wy(WAY_MAX) - s.g.riseDrop, value: brake(k) - brake(k - 1), alpha: 0 });
/** the speed at the start of the second, in a row under the time axis */
const speedNoOf = (s: Shape, k: number) => ({ x: s.gx(k - HALF_SECOND), y: s.g.wy0 - s.g.speedDrop, value: speed(k - 1), alpha: 0 });

/** the bars of the speed taken at the start of each piece, for a piece of this many seconds */
function barsPose(s: Shape, piece: number): Partial<Record<BarId, { x: number; base: number; height: number; width: number; alpha: number }>> {
  const count = Math.round(TIME_SPAN / piece);
  return Object.fromEntries(
    BAR_IDS.slice(0, count).map((id, k) => [id, { x: s.gx((k + HALF_SECOND) * piece), base: s.g.sy0, height: speedAt("brake", START_SPEED, k * piece) * s.syPer, width: piece * s.per * BAR_FILL, alpha: BAR_ALPHA }]),
  );
}
function numbersPose(s: Shape, piece: number): Partial<Record<NumberId, { x: number; y: number; value: number }>> {
  const count = Math.round(TIME_SPAN / piece);
  return Object.fromEntries(
    NUMBER_IDS.slice(0, count).map((id, k) => {
      const v = speedAt("brake", START_SPEED, k * piece);
      return [id, { x: s.gx((k + HALF_SECOND) * piece), y: s.sy(v) + s.g.lift, value: v }];
    }),
  );
}
/** the sum of the pieces: the number at the end of the broken line, and the sum of the coarse pieces kept above it once the pieces are shorter */
const sumPose = (s: Shape, fine: number): Pose<Is> => {
  const sum = pieceWay("brake", START_SPEED, fine > 0 ? FINE_PIECE : COARSE_PIECE, TIME_SPAN);
  const coarse = pieceWay("brake", START_SPEED, COARSE_PIECE, TIME_SPAN);
  return {
    sumNo: { x: s.g.gx1, y: s.wy(sum) + s.g.sumRise, value: sum },
    coarseNo: { x: s.g.gx1, y: s.wy(coarse) + s.g.sumRise + s.g.sumStack, value: coarse, alpha: fine > 0 ? 1 : 0 },
  };
};
const truePose = (s: Shape): Pose<Is> => ({ trueCurve: {}, trueNo: { x: s.g.gx1, y: s.wy(TRUE_END) - s.g.trueDrop, value: TRUE_END } });

type Spec = { pose: Pose<Is>; cues?: Cue<Is>[]; acts?: string[] };

/** the steps of the scene, by the stage they are laid out for */
function stepsOf(s: Shape): Record<string, Spec> {
  const g = s.g;
  const guessEnd = s.wy(START_SPEED * TIME_SPAN);
  return {
    dials: {
      pose: {
        ...roadPose(s, g.homeY),
        ...carAPose(s, g.homeY, 0),
        lblCarA: { text: L("Car"), alpha: 0 },
        odoLabel: { x: g.odoX, y: g.odoLabelY, alpha: 0 },
        odoNo: { x: g.odoX, y: g.odoNoY, alpha: 0 },
        ...dialPose(s, START_SPEED),
      },
      cues: [
        { at: BEGIN, item: "carA", prop: "x", to: s.carAt(START_SPEED * TIME_SPAN), over: TIME_SPAN },
        appear("lblCarA", LABEL_AT),
        appear("odoLabel", LABEL_AT),
        appear("odoNo", LABEL_AT),
      ],
    },
    steady: {
      pose: {
        ...dialPose(s, START_SPEED),
        ...wayAxes(s, 0),
        ...wayLinePose(s, 0),
        d1: { x: s.gx(1), y: s.wy(START_SPEED), alpha: 0 },
        d2: { x: s.gx(2), y: s.wy(START_SPEED * 2), alpha: 0 },
        d3: { x: s.gx(SEC3), y: s.wy(START_SPEED * SEC3), alpha: 0 },
        d4: { x: s.gx(SEC4), y: s.wy(START_SPEED * SEC4), alpha: 0 },
        dNo1: { x: s.gx(1) - g.side, y: s.wy(START_SPEED) + g.above, value: START_SPEED, alpha: 0 },
        dNo2: { x: s.gx(2) - g.side, y: s.wy(START_SPEED * 2) + g.above, value: START_SPEED * 2, alpha: 0 },
        dNo3: { x: s.gx(SEC3) - g.side, y: s.wy(START_SPEED * SEC3) + g.above, value: START_SPEED * SEC3, alpha: 0 },
        dNo4: { x: s.gx(SEC4) - g.side, y: s.wy(START_SPEED * SEC4) + g.above, value: START_SPEED * SEC4, alpha: 0 },
      },
      cues: STEADY_CUES,
    },
    steep: {
      pose: {
        ...wayAxes(s),
        ...wayLinePose(s, 1),
        ...dialPose(s, START_SPEED),
        road: { x0: g.steepX0, y0: g.steepRoadY, x1: s.steepEnd, y1: g.steepRoadY },
        road2: { x0: g.steepX0, y0: g.steepRoad2Y, x1: s.steepFar, y1: g.steepRoad2Y },
        carA: { x: s.steepAt(START_SPEED), base: g.steepRoadY + CAR_LIFT, height: CAR_H, width: CAR_W },
        lblCarA: { text: metresASecond(START_SPEED), alpha: 0 },
        lblCarB: { alpha: 0 },
        legA1: { x0: s.gx(2), y0: s.wy(START_SPEED * 2), x1: s.gx(SEC3), y1: s.wy(START_SPEED * 2) },
        legA2: { x0: s.gx(SEC3), y0: s.wy(START_SPEED * 2), x1: s.gx(SEC3), y1: s.wy(START_SPEED * SEC3) },
        numA1: { x: s.gx(2 + HALF_SECOND), y: s.wy(START_SPEED * 2) - g.below, value: 1 },
        numA2: { x: s.gx(SEC3) + g.side, y: s.wy(START_SPEED * (2 + HALF_SECOND)), value: START_SPEED },
      },
      cues: [appear("lblCarA", LABEL_AT), appear("lblCarB", LABEL_AT)],
      acts: ["fast"],
    },
    brake: {
      pose: {
        ...dialPose(s, START_SPEED),
        ...wayAxes(s),
        wayBrake: { upTo: 0 },
        rise1: { alpha: 0 },
        rise2: { alpha: 0 },
        rise3: { alpha: 0 },
        rise4: { alpha: 0 },
        riseNo1: riseNoOf(s, 1),
        riseNo2: riseNoOf(s, 2),
        riseNo3: riseNoOf(s, SEC3),
        riseNo4: riseNoOf(s, SEC4),
        spNo1: speedNoOf(s, 1),
        spNo2: speedNoOf(s, 2),
        spNo3: speedNoOf(s, SEC3),
        spNo4: speedNoOf(s, SEC4),
        lblRise: { x: g.riseEnd, y: s.wy(WAY_MAX) + g.titleRise, text: L("Distance added each second"), alpha: 0 },
      },
      cues: BRAKE_CUES,
    },
    moment: {
      pose: {
        ...dialPose(s, speed(MOMENT_START)),
        ...wayAxes(s),
        wayBrake: fullBrake,
        lblMark: { text: L("Now"), alpha: 0 },
        lblTangent: { text: L("Steepness"), alpha: 0 },
        tie: { alpha: 0 },
      },
      cues: [appear("lblMark", LABEL_AT), appear("lblTangent", LABEL_AT), appear("tie", LABEL_AT)],
      acts: ["moment"],
    },
    term: {
      pose: {
        ...dialPose(s, speed(MOMENT_START)),
        ...wayAxes(s),
        wayBrake: fullBrake,
        ...markPose(s, MOMENT_START),
        lblMark: { text: L("Now") },
        lblTangent: { text: L("Derivative") },
        tie: {},
        ...rulePose(g.rule1),
      },
    },
    second: {
      pose: {
        ...wayAxes(s),
        wayBrake: fullBrake,
        ...speedAxes(s),
        ...speedLinePose(s, 0),
        ...spdTriangle(s),
        ...rulePose(g.rule1),
        rule2: { ...g.rule2, alpha: 0 },
      },
      cues: [{ at: BEGIN, item: "spdLine", prop: "draw", to: 1, over: MOVE_OVER }, appear("rule2", LABEL_AT)],
    },
    reverse: {
      pose: {
        ...wayAxes(s),
        ...speedAxes(s),
        ...speedLinePose(s, 1),
        guessLine: { x0: g.gx0, y0: s.wy(0), x1: g.gx1, y1: guessEnd, draw: 0 },
        lblGuess: { x: g.gx0 + g.riseX, y: s.wy(WAY_MAX) - g.guessDrop, text: "20 × 4 = 80" },
        strikeA: { x0: s.gx(TIME_SPAN / 2 - CROSS_X), y0: s.wy(START_SPEED * 2 - CROSS_Y), x1: s.gx(TIME_SPAN / 2 + CROSS_X), y1: s.wy(START_SPEED * 2 + CROSS_Y), draw: 0 },
        strikeB: { x0: s.gx(TIME_SPAN / 2 - CROSS_X), y0: s.wy(START_SPEED * 2 + CROSS_Y), x1: s.gx(TIME_SPAN / 2 + CROSS_X), y1: s.wy(START_SPEED * 2 - CROSS_Y), draw: 0 },
      },
      cues: [
        { at: BEGIN, item: "guessLine", prop: "draw", to: 1, over: MOVE_OVER },
        { at: STRIKE_AT, item: "strikeA", prop: "draw", to: 1, over: POINT_OVER },
        { at: STRIKE_AT + STRIKE_GAP, item: "strikeB", prop: "draw", to: 1, over: POINT_OVER },
      ],
    },
    pieces: {
      pose: {
        ...wayAxes(s),
        ...speedAxes(s),
        ...speedLinePose(s, 1),
        ...truePose(s),
        n0: { alpha: 0 },
        n1: { alpha: 0 },
        n2: { alpha: 0 },
        n3: { alpha: 0 },
      },
      cues: [appear("n0", NUMBERS_AT), appear("n1", NUMBERS_AT), appear("n2", NUMBERS_AT), appear("n3", NUMBERS_AT)],
      acts: ["pieces"],
    },
    next: {
      pose: {
        ...wayAxes(s),
        ...speedAxes(s),
        ...speedLinePose(s, 1),
        ...barsPose(s, FINE_PIECE),
        ...truePose(s),
        poly: { fine: WHOLE },
      },
    },
  };
}

const WIDE_STEPS = stepsOf(WIDE);
const NARROW_STEPS = stepsOf(NARROW);
const STEP_IDS = ["dials", "steady", "steep", "brake", "moment", "term", "second", "reverse", "pieces", "next"] as const;

/** the poses of the acts, for one stage */
const fastPose = (s: Shape, v: number): Pose<Is> => ({
  carB: { x: s.steepAt(v), base: s.g.steepRoad2Y + CAR_LIFT, height: CAR_H, width: CAR_W },
  lblCarB: { text: metresASecond(v) },
  fastLine: { x0: s.g.gx0, y0: s.wy(0), x1: s.gx(WAY_MAX / v), y1: s.wy(WAY_MAX) },
  legB1: { x0: s.gx(1), y0: s.wy(v * 2), x1: s.gx(2), y1: s.wy(v * 2) },
  legB2: { x0: s.gx(1), y0: s.wy(v), x1: s.gx(1), y1: s.wy(v * 2) },
  numB1: { x: s.gx(1 + HALF_SECOND), y: s.wy(v * 2) + s.g.below, value: 1 },
  numB2: { x: s.gx(1) - s.g.side, y: s.wy(v * (1 + HALF_SECOND)), value: v },
});
const piecesPose = (s: Shape, fine: number): Pose<Is> => {
  const piece = fine > 0 ? FINE_PIECE : COARSE_PIECE;
  return { ...barsPose(s, piece), ...numbersPose(s, piece), poly: { fine }, ...sumPose(s, fine) };
};

export const scene = defineScene({
  items,
  narrow: NARROW_STAGE,
  wide: WIDE_STAGE,
  steps: STEP_IDS.map((id) => ({
    id,
    pose: WIDE_STEPS[id].pose,
    ...(WIDE_STEPS[id].cues ? { cues: WIDE_STEPS[id].cues } : {}),
    ...(WIDE_STEPS[id].acts ? { acts: WIDE_STEPS[id].acts } : {}),
    narrow: NARROW_STEPS[id].pose,
    ...(NARROW_STEPS[id].cues ? { narrowCues: NARROW_STEPS[id].cues } : {}),
  })),
  acts: {
    fast: { start: FAST_START, pose: (v: number) => fastPose(WIDE, v), narrow: (v: number) => fastPose(NARROW, v) },
    moment: {
      start: MOMENT_START,
      pose: (t: number) => ({ ...markPose(WIDE, t), speedNo: { value: speed(t) } }),
      narrow: (t: number) => markPose(NARROW, t),
    },
    pieces: { start: 0, pose: (fine: number) => piecesPose(WIDE, fine), narrow: (fine: number) => piecesPose(NARROW, fine) },
  },
  links: [
    { item: "odoNo", prop: "value", of: (read) => ((read.value("carA", "x") - read.value("road", "x0")) / Math.max(1, read.value("road", "x1") - read.value("road", "x0"))) * WAY_MAX },
    { item: "needle", prop: "x1", of: (read) => tipOf(read)[0] },
    { item: "needle", prop: "y1", of: (read) => tipOf(read)[1] },
    { item: "tie", prop: "x0", of: (read) => read.value("needle", "x1") },
    { item: "tie", prop: "y0", of: (read) => read.value("needle", "y1") },
    { item: "tie", prop: "x1", of: (read) => read.value("markDot", "x") },
    { item: "tie", prop: "y1", of: (read) => read.value("markDot", "y") },
  ],
});
