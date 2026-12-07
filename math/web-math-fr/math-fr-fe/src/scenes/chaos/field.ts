import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { arcOf, needleTip } from "@/scenes/chaos/dial";
import type { Dial } from "@/scenes/chaos/dial";
import { STAGE_H, clamp01, lerp, sDot, sLine, withAlpha } from "@/scenes/kit";
import type { Stage, StageSize } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { partOf, shareAt } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, frameOf, labelOf, numberOf, pathOf, scaleOf, segmentOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Ctx, Cue, CustomItem, Pose, Read } from "@/scenes/stage/types";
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

// the graph: amount up, time across for T_SPAN hours. every stage has a small graph, which leaves room for the vessel and the
// dial, and a large one, which takes the field when they leave; a custom item reads its share `z` of the way from one to the other
const T_SPAN = 3;
const AMAX = 11;
type Graph = { x0: number; per: number; y0: number; py: number };
const graphOver = (x0: number, to: number, y0: number, top: number): Graph => ({ x0, per: (to - x0) / T_SPAN, y0, py: (top - y0) / AMAX });
const WIDE_GRAPHS: [Graph, Graph] = [graphOver(28, 109, 20, 62), graphOver(20, 110, 20, 66)];
const NARROW_GRAPHS: [Graph, Graph] = [graphOver(16, 80, 22, 62), graphOver(16, 80, 22, 90)];
// the wide stage is 130 by 75 units, the narrow one 100 by 100
const WIDE_SIZE: StageSize = { w: 130, h: 75 };
const NARROW_SIZE: StageSize = { w: 100, h: 100 };
const isNarrowStage = (st: Stage) => st.h > STAGE_H;
const graphAt = (st: Stage, z: number): Graph => {
  const [a, b] = isNarrowStage(st) ? NARROW_GRAPHS : WIDE_GRAPHS;
  return { x0: lerp(a.x0, b.x0, z), per: lerp(a.per, b.per, z), y0: lerp(a.y0, b.y0, z), py: lerp(a.py, b.py, z) };
};
const gxOf = (g: Graph) => (t: number) => g.x0 + t * g.per;
const gyOf = (g: Graph) => (v: number) => g.y0 + v * g.py;

/** the amount a pointer height on the stage stands for, in tenths, held to the range; the pointer drags on the large graph */
export const startAt = (y: number, narrow: boolean) => {
  const g = (narrow ? NARROW_GRAPHS : WIDE_GRAPHS)[1];
  return Math.max(START_RANGE.min, Math.min(START_RANGE.max, Math.round(((y - g.y0) / g.py) * TENTHS) / TENTHS));
};

// the exact curve, worked out once by the page's own integrator for a start of 1; every other start is a multiple of it
const decay: Field = ([x]) => [-K * x];
const CURVE_N = 60;
const DT = T_SPAN / CURVE_N;
const UNIT_CURVE = Array.from(integrate(decay, [1], DT, CURVE_N + 1, "rk4").xs);
const AT_HOUR = Math.round(HOUR / DT);
const speedOf = (v: number) => K * v;
const curvePts = (g: Graph, start: number): Point[] => UNIT_CURVE.map((u, i): Point => [g.x0 + i * DT * g.per, gyOf(g)(start * u)]);
const TRUE_HOUR = HIGH * UNIT_CURVE[AT_HOUR];
/** the share of the start the true curve has fallen to at a time, between the points worked out */
const unitAt = (t: number): number => {
  const u = Math.max(0, Math.min(CURVE_N - 1, t / DT));
  const i = Math.floor(u);
  return lerp(UNIT_CURVE[i], UNIT_CURVE[i + 1], u - i);
};

// the walks of the computer, by Euler's method: the amount at the end of every step
const walkOf = (h: number): number[] => Array.from(integrate(decay, [HIGH], h, Math.round(HOUR / h) + 1, "euler").xs);
const QUARTER_WALK = walkOf(QUARTER);
const quarterPtsOf = (g: Graph): Point[] => QUARTER_WALK.map((v, i): Point => [g.x0 + i * QUARTER * g.per, gyOf(g)(v)]);
const FORECAST_END = HIGH - speedOf(HIGH) * HOUR;
const forecastAt = (g: Graph, t: number): Point => [g.x0 + t * g.per, gyOf(g)(HIGH - speedOf(HIGH) * t)];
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
const wayOf = (g: Graph, fine: number): Point[] => COARSE_POLY.map((c, j): Point => [g.x0 + j * FINE * g.per, gyOf(g)(lerp(c, FINE_POLY[j], fine))]);
const walkEnd = (fine: number) => lerp(COARSE_POLY[POLY_N], FINE_POLY[POLY_N], fine);

// the vessel of the medicine, with its scale of 10 divisions; the level is drawn at the vessel's own scale
const WALL = 0.8;
const LEVEL_RISE = 3.2;
type Vessel = { x0: number; x1: number; base: number; per: number; head: number; scaleX: number; label: Point; numX: number };
type Tie = { on: boolean; x0: number; x1: number };

// the dial of the speed of removal; its arc and needle are the same size on every stage
const DIAL: Dial = { x: 80, y: 52, r: 9, max: HIGH, needle: 7.5 };

// the marks of the axes
const TIME_DIVS = 12;
const TICK_EVERY = 0.5;
const TIME_GAP = 3.5;
// the weights of lines, in pixels, and the radii of dots
const LINE_W = 3;
const CURVE_W = 2.5;
const THIN_W = 1;
const DASH = [4, 3];
const DOT_SIZE = 4;
const WALK_DOT_SIZE = 4;
const TRUE_DOT_SIZE = 7;
const HANDLE_SIZE = 6;

// the direction field: rows of strokes from the top, columns every 1 / cols to the hour
const ROWS = 10;
const ROW_LOW = 1;
const ROW_HIGH = 10.5;
const ROW_STEP = (ROW_HIGH - ROW_LOW) / (ROWS - 1);
const WIDE_FIELD = { cols: 8, len: 3.2 };
const NARROW_FIELD = { cols: 4, len: 4 };
const FIELD_W = 1.4;
const LIT_W = 2.6;
const FIELD_ALPHA = 1;
// a stroke is lit when its place has been passed by the riding point and lies within this many stage units of the curve
const LIT_BAND = 3;
const NO_RIDE = -1;
const FIELD_DIM = 0.45;
const PALE = 0.35;
const PALE_STARTS = [2, 4, 8, HIGH];
const rowAmount = (r: number) => ROW_HIGH - r * ROW_STEP;
const fieldOf = (st: Stage) => (isNarrowStage(st) ? NARROW_FIELD : WIDE_FIELD);

// the equal halvings: marks on the curve every half-life, and the brackets under the axis
const BRACKET_TICK = 1;
const MARK_AT = [0, 1, 2, 3].map((i) => i * HALF_LIFE);

// numbers beside the curve at one hour: the share of one amount unit's height they stand off, and beside the pieces
const NO_SHARE = 1.1;
const PIECE_SIDE = 2.5;
const PIECE_RISE = 4.2;
const RULE_T = 0.8;
const RULE_V = 9.7;
const TERM_V = 8;
const ANSWER_T = 1.4;
const ANSWER_RISE = 3.5;
const ANSWER_SIDE = 2;

// the timing of a step in seconds from its entry
const BEGIN = 0.5;
const LINE_OVER = 1.2;
const POINT_OVER = 0.3;
const ROWS_OVER = 2.5;
const RIDE_OVER = 3.5;
const SHRINK_AT = 1.8;
const SHRINK_OVER = 0.8;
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
const AMOUNT_TICKS = [0, LOW, HIGH];
const QUARTER_IDS = ["q1", "q2", "q3", "q4"] as const;
const QUARTER_NUMBER_IDS = ["qn1", "qn2", "qn3", "qn4"] as const;
const HALF_IDS = ["h1", "h2", "h3"] as const;
const HALF_NUMBER_IDS = ["hn1", "hn2", "hn3"] as const;
const GUIDE_IDS = ["gd1", "gd2", "gd3"] as const;
const BRACKET_IDS = ["br1", "br2", "br3"] as const;
const BRACKET_NUMBER_IDS = ["bn1", "bn2", "bn3"] as const;

const markPoint = (g: Graph, i: number): Point => [g.x0 + MARK_AT[i] * g.per, gyOf(g)(HIGH / 2 ** i)];

/** a curve through points that depend on the stage's graph, drawn up to a share of its length; it declares the boxes of its segments */
const curveOf = (colour: () => string, weight: number, ptsOf: (g: Graph, st: Stage) => Point[]): CustomItem<"draw" | "z"> => ({
  kind: "custom",
  props: ["draw", "z"],
  draw: ({ pen, st }: Ctx, p: Record<"draw" | "z", number>) => {
    const pts = partOf(ptsOf(graphAt(st, p.z), st), p.draw);
    if (pts.length > 1) sLine(pen, st, pts, colour(), weight);
  },
  marks: ({ st }: Ctx, p: Record<"draw" | "z", number>) => {
    const pts = partOf(ptsOf(graphAt(st, p.z), st), p.draw);
    return pts.length > 1 ? [{ pts, r: half(st, weight) }] : [];
  },
});

/** the bracket under the axis between the marks i and i + 1, whose height depends on the stage */
const bracketOf = (i: number) =>
  curveOf(
    () => MUTED,
    THIN_W,
    (g, st) => {
      const [a, b] = [g.x0 + MARK_AT[i] * g.per, g.x0 + MARK_AT[i + 1] * g.per];
      const y = g.y0 - specOf(st).bracketDrop;
      return [[a, y + BRACKET_TICK], [a, y], [b, y], [b, y + BRACKET_TICK]];
    },
  );

/** the direction field: every stroke is as steep as the rule says at its place; the strokes near the riding point are lit */
const fieldItem: CustomItem<"rows" | "ride" | "span" | "z"> = {
  kind: "custom",
  props: ["rows", "ride", "span", "z"],
  draw: ({ pen, st }: Ctx, p: Record<"rows" | "ride" | "span" | "z", number>) => {
    const g = graphAt(st, p.z);
    const [gx, gy] = [gxOf(g), gyOf(g)];
    const { cols, len } = fieldOf(st);
    for (let r = 0; r < ROWS; r += 1) {
      const show = clamp01(p.rows - r);
      if (show <= 0) continue;
      const v = rowAmount(r);
      const angle = Math.atan2(-speedOf(v) * g.py, g.per);
      const dx = (Math.cos(angle) * len * show) / 2;
      const dy = (Math.sin(angle) * len * show) / 2;
      for (let c = 0; c < T_SPAN * cols; c += 1) {
        const t = (c + CENTRE) / cols;
        if (t > p.span) continue;
        const [x, y] = [gx(t), gy(v)];
        const lit = p.ride >= 0 && t <= p.ride && Math.abs(y - gy(HIGH * unitAt(t))) < LIT_BAND;
        withAlpha(pen, FIELD_ALPHA, () => sLine(pen, st, [[x - dx, y - dy], [x + dx, y + dy]], lit ? TWO : MUTED, lit ? LIT_W : FIELD_W));
      }
    }
  },
  // one box for each row of strokes that is shown, as thick as a stroke is long
  marks: ({ st }: Ctx, p: Record<"rows" | "ride" | "span" | "z", number>): Mark[] => {
    const g = graphAt(st, p.z);
    const { cols, len } = fieldOf(st);
    const endCol = Math.min(Math.floor(p.span * cols - CENTRE), T_SPAN * cols - 1);
    if (endCol < 0) return [];
    const marks: Mark[] = [];
    for (let r = 0; r < ROWS; r += 1) {
      if (p.rows - r <= 0) continue;
      const y = gyOf(g)(rowAmount(r));
      marks.push({ pts: [[gxOf(g)(CENTRE / cols), y], [gxOf(g)((endCol + CENTRE) / cols), y]], r: len / 2 + half(st, LIT_W) });
    }
    return marks;
  },
};

/** the first forecast: a straight line down from the start, solid up to `solid` hours and dashed after, drawn to `draw` hours */
const forecastItem: CustomItem<"draw" | "solid" | "z"> = {
  kind: "custom",
  props: ["draw", "solid", "z"],
  draw: ({ pen, st }: Ctx, p: Record<"draw" | "solid" | "z", number>) => {
    const g = graphAt(st, p.z);
    const solid = Math.min(p.solid, p.draw);
    if (solid > 0) sLine(pen, st, [forecastAt(g, 0), forecastAt(g, solid)], TWO, LINE_W);
    if (p.draw > solid) {
      pen.ctx.setLineDash(DASH);
      sLine(pen, st, [forecastAt(g, solid), forecastAt(g, p.draw)], TWO, LINE_W);
      pen.ctx.setLineDash([]);
    }
  },
  marks: ({ st }: Ctx, p: Record<"draw" | "solid" | "z", number>) => {
    const g = graphAt(st, p.z);
    return p.draw > 0 ? [{ pts: [forecastAt(g, 0), forecastAt(g, p.draw)], r: half(st, LINE_W) }] : [];
  },
};

/** the walk of the computer, turned part way from steps of 5 minutes to steps of 1 minute */
const walkItem: CustomItem<"fine" | "z"> = {
  kind: "custom",
  props: ["fine", "z"],
  draw: ({ pen, st }: Ctx, p: Record<"fine" | "z", number>) => {
    const pts = wayOf(graphAt(st, p.z), p.fine);
    sLine(pen, st, pts, TWO, LINE_W);
    // the joints of the coarse line, which turn into the finer line
    withAlpha(pen, 1 - p.fine, () => pts.forEach(([x, y], j) => j % COARSE_JUMP === 0 && sDot(pen, st, x, y, JOINT_SIZE, TWO)));
  },
  marks: ({ st }: Ctx, p: Record<"fine" | "z", number>) => [{ pts: wayOf(graphAt(st, p.z), p.fine), r: half(st, LINE_W) }],
};

/** the curves of earlier starts, pale */
const paleItem: CustomItem<"z"> = {
  kind: "custom",
  props: ["z"],
  draw: ({ pen, st }: Ctx, p: Record<"z", number>) => PALE_STARTS.forEach((s) => sLine(pen, st, curvePts(graphAt(st, p.z), s), ONE, THIN_W)),
  marks: ({ st }: Ctx, p: Record<"z", number>) => PALE_STARTS.map((s) => ({ pts: curvePts(graphAt(st, p.z), s), r: half(st, THIN_W) })),
};

/** the curve from the start the reader chose */
const ownItem: CustomItem<"start" | "z"> = {
  kind: "custom",
  props: ["start", "z"],
  draw: ({ pen, st }: Ctx, p: Record<"start" | "z", number>) => sLine(pen, st, curvePts(graphAt(st, p.z), p.start), ONE, CURVE_W),
  marks: ({ st }: Ctx, p: Record<"start" | "z", number>) => [{ pts: curvePts(graphAt(st, p.z), p.start), r: half(st, CURVE_W) }],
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
  lblTime: labelOf(() => MUTED, "left"),
  lblAmount: labelOf(() => MUTED, "left"),
  ...byId(TICK_IDS, () => numberOf(() => MUTED, "center", trim)),
  ...byId(AMOUNT_IDS, () => numberOf(() => MUTED, "right", trim)),
  tie: segmentOf(() => MUTED, THIN_W),
  levelDot: dotOf(() => SKY),

  forecast: forecastItem,
  guessDot: dotOf(() => TWO),
  calcNaive: labelOf(() => INK, "left", { of: "guessDot", sides: ["right", "right above", "right below"] }),
  guessNo: numberOf(() => MUTED, "right", trim),
  gdGuess: segmentOf(() => MUTED, THIN_W),
  answerLine: labelOf(() => INK, "right"),
  quarterWalk: curveOf(() => TWO, LINE_W, quarterPtsOf),
  ...byId(QUARTER_IDS, () => dotOf(() => TWO)),
  ...byId(QUARTER_NUMBER_IDS, (i) => numberOf(() => INK, i % 2 === 0 ? "left" : "right", i + 1 < QUARTERS ? trim : fixed)),

  lblPiece: labelOf(() => TWO, "left"),
  walkNo: numberOf(() => TWO, "right", fixed),
  trueDot: dotOf(() => ONE),
  trueNo: numberOf(() => ONE, "left", trim),
  gdTrue: segmentOf(() => MUTED, THIN_W),

  answer: curveOf(() => ONE, CURVE_W, (g) => curvePts(g, HIGH)),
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

  h0: dotOf(() => ONE),
  ...byId(HALF_IDS, () => dotOf(() => ONE)),
  ...byId(HALF_NUMBER_IDS, () => numberOf(() => INK, "right", trim)),
  ...byId(GUIDE_IDS, () => segmentOf(() => MUTED, THIN_W)),
  ...byId(BRACKET_IDS, (i) => bracketOf(i)),
  ...byId(BRACKET_NUMBER_IDS, () => numberOf(() => MUTED, "center", minutes)),
};
type Is = typeof items;
type Part = { pose: Pose<Is>; cues?: Cue<Is>[] };

/** where the things of a stage stand that do not depend on the graph: the vessel, the dial and the places of texts */
type Spec = {
  narrow: boolean;
  graphs: [Graph, Graph];
  vessel: Vessel;
  tie: Tie;
  dial: Dial;
  speedAt: Point;
  dialLabel: Point;
  calc: Point;
  timeText: string;
  tickY: number;
  tickLeft: number;
  // the places of the label of the amount axis over the small and over the large graph, and of the lines at the top of the large one
  amountText: string;
  amountAt: [Point, Point];
  topAt: Point;
  // where the label of the length of the pieces stands on the graph: the time and the amount
  pieceAt: Point;
  quarterRise: number;
  quarterSide: number;
  // the place of the right-aligned numbers of the quarters under their dots: the side (right of the dot when positive) and the drop
  belowSide: number;
  belowDrop: number;
  // how far a number at the end of the curve stands to the side of its dot
  noSide: number;
  // the width of a number of four signs, to stand it clear of the amount axis
  numberWidth: number;
  // how far under the time axis the brackets of the halvings stand, and how far under a bracket its number
  bracketDrop: number;
  bracketNoDrop: number;
};
const specOf = (st: Stage): Spec => (isNarrowStage(st) ? NARROW_SPEC : WIDE_SPEC);

const WIDE_SPEC: Spec = {
  narrow: false,
  graphs: WIDE_GRAPHS,
  vessel: { x0: 3, x1: 13, base: 20, per: WIDE_GRAPHS[0].py, head: 2, scaleX: 15, label: [3, 70.5], numX: 8 },
  tie: { on: true, x0: 16.5, x1: 20.5 },
  dial: { ...DIAL, x: 92, y: 44 },
  speedAt: [92, 56.5],
  dialLabel: [92, 62.5],
  calc: [92, 39],
  timeText: L("Time, hours"),
  tickY: 16.2,
  tickLeft: 3,
  amountText: L("Amount, units"),
  amountAt: [[24, 66.5], [17, 70.5]],
  topAt: [125, 70.5],
  pieceAt: [1.4, 6],
  quarterRise: 4,
  quarterSide: 1.5,
  belowSide: -1.5,
  belowDrop: 4,
  noSide: 1.8,
  numberWidth: 5.8,
  bracketDrop: 9,
  bracketNoDrop: 4.5,
};

const NARROW_SPEC: Spec = {
  narrow: true,
  graphs: NARROW_GRAPHS,
  vessel: { x0: 36, x1: 50, base: 71, per: 2, head: 1, scaleX: 52, label: [36, 97], numX: 58.7 },
  tie: { on: false, x0: 0, x1: 0 },
  dial: { ...DIAL, x: 82, y: 80 },
  speedAt: [82, 74.2],
  dialLabel: [82, 96.5],
  calc: [77, 67.4],
  timeText: L("Hours"),
  tickY: 15.2,
  tickLeft: 4.3,
  amountText: L("Units"),
  amountAt: [[2, 66], [2, 96.3]],
  topAt: [96, 96.3],
  pieceAt: [1.9, 6],
  quarterRise: 5.5,
  quarterSide: 1.5,
  belowSide: 1.5,
  belowDrop: 7,
  noSide: 3,
  numberWidth: 9.9,
  bracketDrop: 12.5,
  bracketNoDrop: 5,
};

/** where everything of a stage stands over one of its graphs */
type Layout = { s: Spec; z: number; g: Graph; gx: (t: number) => number; gy: (v: number) => number };
const layoutOf = (s: Spec, z: number): Layout => ({ s, z, g: s.graphs[z], gx: gxOf(s.graphs[z]), gy: gyOf(s.graphs[z]) });

// poses shared by steps
const vesselPose = (lay: Layout, amount: number) => {
  const v = lay.s.vessel;
  return {
    vessel: { x0: v.x0, y0: v.base, x1: v.x1, y1: v.base + (HIGH + v.head) * v.per },
    vesselScale: { x0: v.scaleX, y0: v.base, x1: v.scaleX, y1: v.base + HIGH * v.per },
    level: { x: (v.x0 + v.x1) / 2, base: v.base, height: amount * v.per, width: v.x1 - v.x0 - 2 * WALL },
    levelNo: { x: v.numX },
    lblVessel: { x: v.label[0], y: v.label[1], text: L("Medicine") },
  };
};
const dialPose = (lay: Layout, value: number) => {
  const s = lay.s;
  return {
    dial: { x: s.dial.x - DIAL.x, y: s.dial.y - DIAL.y },
    dialLabel: { x: s.dialLabel[0], y: s.dialLabel[1], text: L("Speed, units") },
    needle: { x0: s.dial.x, y0: s.dial.y },
    speedNo: { x: s.speedAt[0], y: s.speedAt[1], value },
  };
};
const calcPose = (lay: Layout, amount: number) => ({ calcRule: { x: lay.s.calc[0], y: lay.s.calc[1], text: ruleText(amount) } });
/** the axes, whole from the first step on, with the numbers of the time axis under it and of the amount axis beside it */
const axesPose = (lay: Layout) => {
  const { s, g, gx, gy } = lay;
  return {
    timeAxis: { x0: gx(0), y0: g.y0, x1: gx(T_SPAN), y1: g.y0, draw: 1 },
    amountAxis: { x0: gx(0), y0: g.y0, x1: gx(0), y1: gy(AMAX) },
    lblTime: { x: gx(T_SPAN) + TIME_GAP, y: s.tickY, text: s.timeText },
    lblAmount: { x: s.amountAt[lay.z][0], y: s.amountAt[lay.z][1], text: s.amountText },
    ...byId(TICK_IDS, (i) => ({ x: gx((i + 1) * TICK_EVERY), y: s.tickY, value: (i + 1) * TICK_EVERY, alpha: s.narrow && i % 2 === 0 ? 0 : 1 })),
    ...byId(AMOUNT_IDS, (i) => ({ x: gx(0) - s.tickLeft, y: gy(AMOUNT_TICKS[i]), value: AMOUNT_TICKS[i] })),
  };
};
const tiePose = (lay: Layout) => ({ tie: { x0: lay.s.tie.x0, x1: lay.s.tie.x1, alpha: lay.s.tie.on ? 1 : 0 }, levelDot: { x: lay.gx(0) } });
/** the dots of the true amount and of the first forecast at one hour */
const hourPose = (lay: Layout) => ({ trueDot: { x: lay.gx(HOUR), y: lay.gy(TRUE_HOUR), size: TRUE_DOT_SIZE } });
const noRise = (lay: Layout) => lay.g.py * NO_SHARE;

const appear = (item: keyof Is & string, at: number, over = POINT_OVER): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over }) as Cue<Is>;

/** the pose of the quarters of an hour taken so far: the walk, its dots with their numbers, the level and the dial */
const quartersPose = (lay: Layout, taken: number) => {
  const amount = QUARTER_WALK[Math.round(taken)];
  const pts = quarterPtsOf(lay.g);
  const shown = (i: number) => (taken > i ? 1 : 0);
  return {
    level: { height: amount * lay.s.vessel.per },
    speedNo: { value: speedOf(amount) },
    calcRule: { text: ruleText(amount) },
    quarterWalk: { draw: shareAt(pts, Math.round(taken)) },
    ...byId(QUARTER_IDS, (i) => ({ x: pts[i + 1][0], y: pts[i + 1][1], size: DOT_SIZE, alpha: shown(i) })),
    // the numbers stand above their dots and right of them, and below and left of them in turn, so neighbours keep apart
    ...byId(QUARTER_NUMBER_IDS, (i) => {
      const above = i % 2 === 0;
      return {
        x: pts[i + 1][0] + (above ? lay.s.quarterSide : lay.s.belowSide),
        y: pts[i + 1][1] + (above ? lay.s.quarterRise : -lay.s.belowDrop),
        value: QUARTER_WALK[i + 1],
        alpha: shown(i),
      };
    }),
  };
};

const pieceLabel = (fine: number) => L("Piece: {{n}} min", { n: Math.round((fine > 0 ? FINE : COARSE) * MINUTES) });

/** the poses and cues of the first four steps on one stage: the vessel, the dial and the small graph */
const earlyParts = (lay: Layout): Part[] => {
  const { gx, gy } = lay;
  const axes = axesPose(lay);
  const tie = tiePose(lay);
  const guess = { x: gx(HOUR), y: gy(FORECAST_END), size: DOT_SIZE };
  return [
    { pose: { ...vesselPose(lay, HIGH), ...dialPose(lay, speedOf(HIGH)), ...calcPose(lay, HIGH), ...axes } },
    {
      pose: {
        ...vesselPose(lay, HIGH),
        ...dialPose(lay, speedOf(HIGH)),
        ...axes,
        ...tie,
        forecast: { draw: 0, solid: HOUR },
        guessDot: { ...guess, alpha: 0 },
        calcNaive: { text: `${HIGH} − ${trim(speedOf(HIGH))} = ${trim(FORECAST_END)}`, alpha: 0 },
      },
      cues: [{ at: BEGIN, item: "forecast", prop: "draw", to: HOUR, over: LINE_OVER }, appear("guessDot", BEGIN + LINE_OVER), appear("calcNaive", BEGIN + LINE_OVER)],
    },
    {
      pose: {
        ...vesselPose(lay, QUARTER_WALK[1]),
        ...dialPose(lay, speedOf(QUARTER_WALK[1])),
        ...calcPose(lay, QUARTER_WALK[1]),
        ...axes,
        ...tie,
        forecast: { draw: HOUR, solid: QUARTER },
        guessDot: guess,
        q1: { x: quarterPtsOf(lay.g)[1][0], y: quarterPtsOf(lay.g)[1][1], size: DOT_SIZE },
      },
    },
    {
      pose: {
        ...vesselPose(lay, HIGH),
        ...dialPose(lay, speedOf(HIGH)),
        ...calcPose(lay, HIGH),
        ...axes,
        ...tie,
        quarterWalk: { draw: 1 },
      },
    },
  ];
};

/** the poses and cues of the steps after the quarters on one stage: the large graph alone */
const lateParts = (lay: Layout): Part[] => {
  const { gx, gy, g, s } = lay;
  const axes = axesPose(lay);
  const hour = hourPose(lay);
  const whole = { draw: 1, z: lay.z };
  // the amount axis gives up its ticks at 5 to the numbers that stand in their place
  const noFive = { an5: { ...axes.an5, alpha: 0 } };
  const marginOf = (v: number) => ({ x: gx(0) - s.tickLeft, y: gy(v) });
  const dot = (v: number, size: number) => ({ x: gx(HOUR), y: gy(v), size });
  const guideTo = (v: number) => ({ x0: gx(0), y0: gy(v), x1: gx(HOUR), y1: gy(v), alpha: 0 });
  return [
    {
      pose: {
        ...axes,
        walk: { fine: 0, z: lay.z, alpha: 0 },
        lblPiece: { x: gx(s.pieceAt[0]), y: gy(s.pieceAt[1]), text: pieceLabel(0), alpha: 0 },
        walkNo: { x: gx(HOUR) - s.noSide, y: gy(walkEnd(0)) - noRise(lay), alpha: 0 },
        hourLine: { x0: gx(HOUR), y0: g.y0, x1: gx(HOUR), y1: gy(TRUE_HOUR), alpha: 0 },
        walkDot: { x: gx(HOUR), size: WALK_DOT_SIZE, alpha: 0 },
        trueDot: { ...hour.trueDot, alpha: 0 },
        trueNo: { x: gx(HOUR) + s.noSide, y: gy(TRUE_HOUR) + noRise(lay), value: TRUE_HOUR, alpha: 0 },
        answer: { ...whole, alpha: 0 },
      },
      cues: [
        { at: BEGIN, item: "answer", prop: "alpha", to: ANSWER_UNDER, over: FADE_IN_OVER },
        ...(["walk", "lblPiece", "walkNo", "hourLine", "walkDot", "trueDot", "trueNo"] as const).map((id) => appear(id, BEGIN)),
      ],
    },
    {
      pose: {
        ...axes,
        answer: whole,
        lblAnswer: { x: gx(ANSWER_T) + ANSWER_SIDE, y: gy(HIGH * unitAt(ANSWER_T)) + ANSWER_RISE, text: L("Answer") },
        lblRule: { x: gx(RULE_T), y: gy(RULE_V), text: L("speed = 0.8 × amount") },
        lblTerm: { x: gx(RULE_T), y: gy(TERM_V), text: L("Differential equation") },
      },
    },
    {
      pose: {
        ...axes,
        answer: whole,
        forecast: { draw: HOUR, solid: HOUR, z: lay.z },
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
      pose: {
        ...axes,
        answer: whole,
        field: { rows: 0, ride: 0, span: T_SPAN, z: lay.z },
        rider: { x: gx(0), y: gy(HIGH), size: DOT_SIZE },
      },
      cues: [
        { at: BEGIN, item: "field", prop: "rows", to: ROWS, over: ROWS_OVER },
        { at: BEGIN + ROWS_OVER, item: "field", prop: "ride", to: T_SPAN, over: RIDE_OVER },
      ],
    },
    {
      pose: {
        ...axes,
        answer: { ...whole, alpha: PALE },
        pale: { z: lay.z, alpha: PALE },
        field: { rows: ROWS, ride: NO_RIDE, span: T_SPAN, z: lay.z, alpha: FIELD_DIM },
      },
    },
    {
      // the marks stand on the curve; their numbers stand left of the amount axis, joined to them by thin lines, clear of the strokes
      pose: {
        ...axes,
        ...noFive,
        answer: whole,
        field: { rows: ROWS, ride: NO_RIDE, span: T_SPAN, z: lay.z, alpha: FIELD_DIM },
        h0: { x: gx(0), y: gy(HIGH), size: DOT_SIZE },
        ...byId(HALF_IDS, (i) => ({ x: markPoint(g, i + 1)[0], y: markPoint(g, i + 1)[1], size: DOT_SIZE, alpha: 0 })),
        ...byId(GUIDE_IDS, (i) => ({ x0: gx(0), y0: markPoint(g, i + 1)[1], x1: markPoint(g, i + 1)[0], y1: markPoint(g, i + 1)[1], alpha: 0 })),
        ...byId(HALF_NUMBER_IDS, (i) => ({ ...marginOf(HIGH / 2 ** (i + 1)), value: HIGH / 2 ** (i + 1), alpha: 0 })),
        ...byId(BRACKET_IDS, () => ({ ...whole, alpha: 0 })),
        ...byId(BRACKET_NUMBER_IDS, (i) => ({ x: (gx(MARK_AT[i]) + gx(MARK_AT[i + 1])) / 2, y: g.y0 - s.bracketDrop - s.bracketNoDrop, value: HALF_LIFE * MINUTES, alpha: 0 })),
      },
      cues: [
        ...HALF_IDS.flatMap((id, i) => [appear(id, BEGIN + i * MARK_GAP), appear(GUIDE_IDS[i], BEGIN + i * MARK_GAP), appear(HALF_NUMBER_IDS[i], BEGIN + i * MARK_GAP)]),
        ...BRACKET_IDS.flatMap((id, i) => [appear(id, BEGIN + (i + 1) * MARK_GAP), appear(BRACKET_NUMBER_IDS[i], BEGIN + (i + 1) * MARK_GAP)]),
      ],
    },
    {
      pose: {
        ...axes,
        ...noFive,
        answer: whole,
        field: { rows: ROWS, ride: NO_RIDE, span: T_SPAN, z: lay.z, alpha: FIELD_DIM },
        guessDot: dot(FORECAST_END, DOT_SIZE),
        trueDot: dot(TRUE_HOUR, TRUE_DOT_SIZE),
        gdGuess: { ...guideTo(FORECAST_END), alpha: 1 },
        gdTrue: { ...guideTo(TRUE_HOUR), alpha: 1 },
        guessNo: { ...marginOf(FORECAST_END), value: FORECAST_END },
        trueNo: { x: gx(0) - s.tickLeft - s.numberWidth, y: gy(TRUE_HOUR), value: TRUE_HOUR },
        answerLine: { x: s.topAt[0], y: s.topAt[1], text: L("Answer: {{a}}, not {{b}}", { a: fixed(TRUE_HOUR), b: trim(FORECAST_END) }) },
      },
    },
  ];
};

const WIDE_PARTS = [...earlyParts(layoutOf(WIDE_SPEC, 0)), ...lateParts(layoutOf(WIDE_SPEC, 1))];
const NARROW_PARTS = [...earlyParts(layoutOf(NARROW_SPEC, 0)), ...lateParts(layoutOf(NARROW_SPEC, 1))];
const IDS = ["dose", "naive", "wrong", "quarters", "finer", "term", "piece", "field", "starts", "half", "next"];
const ACTED: Record<string, string[]> = { quarters: ["quarter"], finer: ["finer"], starts: ["start"] };

/** the pose a draggable start puts in the picture */
const startPose = (lay: Layout, v: number) => ({
  own: { start: v, z: lay.z },
  handle: { x: lay.gx(0), size: HANDLE_SIZE },
  startNo: { x: lay.s.topAt[0], y: lay.s.topAt[1], value: v },
});

/** the amount the vessel shows, read from its level and its scale */
const amountOf = (read: Read<Is>) => read.value("level", "height") / (((read.value("vesselScale", "y1") - read.value("vesselScale", "y0")) / HIGH) || 1);
const levelTop = (read: Read<Is>) => read.value("level", "base") + read.value("level", "height");
const dialOf = (read: Read<Is>): Dial => ({ ...DIAL, x: read.value("needle", "x0"), y: read.value("needle", "y0") });
/** the height of an amount on the graph in the picture, read from the amount axis */
const heightOf = (read: Read<Is>, v: number) => read.value("amountAxis", "y0") + (v * (read.value("amountAxis", "y1") - read.value("amountAxis", "y0"))) / AMAX;
const riseOf = (read: Read<Is>) => ((read.value("amountAxis", "y1") - read.value("amountAxis", "y0")) / AMAX) * NO_SHARE;

export const scene = defineScene({
  items,
  narrow: NARROW_SIZE,
  wide: WIDE_SIZE,
  steps: WIDE_PARTS.map((part, i) => ({
    id: IDS[i],
    pose: part.pose,
    ...(part.cues ? { cues: part.cues } : {}),
    ...(ACTED[IDS[i]] ? { acts: ACTED[IDS[i]] } : {}),
    narrow: NARROW_PARTS[i].pose,
    ...(NARROW_PARTS[i].cues ? { narrowCues: NARROW_PARTS[i].cues } : {}),
  })),
  acts: {
    quarter: { start: QUARTERS, pose: (taken: number) => quartersPose(layoutOf(WIDE_SPEC, 0), taken), narrow: (taken: number) => quartersPose(layoutOf(NARROW_SPEC, 0), taken) },
    finer: {
      start: 0,
      pose: (fine: number) => ({ walk: { fine }, lblPiece: { text: pieceLabel(fine) } }),
    },
    start: { start: START_AT, pose: (v: number) => startPose(layoutOf(WIDE_SPEC, 1), v), narrow: (v: number) => startPose(layoutOf(NARROW_SPEC, 1), v) },
  },
  links: [
    { item: "levelNo", prop: "value", of: (read) => amountOf(read) },
    // beside the scale the number stands at the level, above the level inside a wide vessel
    { item: "levelNo", prop: "y", of: (read) => levelTop(read) + (read.value("levelNo", "x") > read.value("vessel", "x1") ? 0 : LEVEL_RISE) },
    { item: "tie", prop: "y0", of: (read) => levelTop(read) },
    { item: "tie", prop: "y1", of: (read) => heightOf(read, amountOf(read)) },
    { item: "levelDot", prop: "y", of: (read) => heightOf(read, amountOf(read)) },
    { item: "needle", prop: "x1", of: (read) => needleTip(dialOf(read), read.value("speedNo", "value"))[0] },
    { item: "needle", prop: "y1", of: (read) => needleTip(dialOf(read), read.value("speedNo", "value"))[1] },
    { item: "walkNo", prop: "value", of: (read) => walkEnd(read.value("walk", "fine")) },
    { item: "walkNo", prop: "y", of: (read) => heightOf(read, walkEnd(read.value("walk", "fine"))) - riseOf(read) },
    { item: "rider", prop: "x", of: (read) => read.value("timeAxis", "x0") + (Math.max(0, read.value("field", "ride")) * (read.value("timeAxis", "x1") - read.value("timeAxis", "x0"))) / T_SPAN },
    { item: "rider", prop: "y", of: (read) => heightOf(read, HIGH * unitAt(read.value("field", "ride"))) },
    { item: "walkDot", prop: "y", of: (read) => heightOf(read, walkEnd(read.value("walk", "fine"))) },
    { item: "handle", prop: "y", of: (read) => heightOf(read, read.value("own", "start")) },
  ],
});
