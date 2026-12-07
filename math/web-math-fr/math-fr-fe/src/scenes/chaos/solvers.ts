import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num } from "@/lib/storyline";
import { lerp, sBox, sDot, sFrame, sLine, sRing } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { lerpPoint, partOf } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, frameOf, labelOf, numberOf, pathOf, segmentOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import type { Ctx, Cue, CustomItem, Item, Pose, Read, Step } from "@/scenes/stage/types";
import { oscillator } from "@/systems/flow";
import { AIMS, COARSE, FIRST, METHODS, TURN, factorOf, orderOf, readsOf, rowOf, totalReads } from "@/systems/solvers";

// the errors of the three methods are told apart by the colours of the three paths
export { slopeOf } from "@/systems/solvers";

// the weight on its spring: its size sets the rest, as shares of the weight's width
const WEIGHT_SHAPE = 5 / 6;
const COIL_SHAPE = 1.6 / 6;
const LEAD_SHAPE = 1.2 / 6;
const COILS = 5;
const TILT_ANGLE = 0.7;
// the arrow head of the third axis, relative to its tip
const Z_HEAD_LEN = 2.5;
const Z_HEAD_WIDE = 1.5;
const CIRCLE_N = 120;
const LOOP_W = 1.5;
const PATH_W = 2;
// the midpoint path is drawn thicker, so it shows as a border where the Runge-Kutta path lies on it
const WIDE_PATH_W = 5;
// the margin of the frame of the plane, in units of the state
const FRAME_PAD = 0.4;
const PIECE_W = 2.5;
const THIN = 1;
const RING_R = 1.2;
const DOT_PX = 5;
const PROBE_PX = 4;
const HEAD = 1.6;
const HEAD_ANGLE = 0.5;
const DASH = [4, 3];
const EPS = 1e-9;
// how long a direction piece is, in pieces: the short one first drawn, and the one that stands at the end of a piece
const SHORT = 0.3;
const ARROW_PIECES = 0.35;
const EULER_DIM = 0.35;
// the cause on one piece: arrows a share of a piece long, set off from the piece by a share of it, with heads that can be seen
const PULL_PIECES = 1.5;
const PULL_OFF = 0.6;
const PULL_HEAD = 4;
const PULL_W = 3;
// the room the names of the pulls and of the third axis need above and beside what they name
const NAME_ROOM = 3;
const TILT_WIDE = 1.2;
const ZLEN_WIDE = 22;

// the seconds of the motions of a step from its entry
const PERIOD = 4;
const BEGIN = 0.5;
const CAM_OVER = 1.2;
const SHOW_OVER = 0.5;
// the items of a step wait for those of the step before to fade out, which takes a third of a second
const ENTER_AT = 0.6;
const GROW_OVER = 0.8;
// the camera leaves a view only when what stood in it has faded, and what follows comes when the camera has arrived
const LEAVE_WAIT = 0.5;
// a path is drawn while the camera is still on its way back, so the whole step is over in about six seconds
const BACK_AFTER = LEAVE_WAIT + 0.4;
const OUT_GAP_AT = ENTER_AT + SHOW_OVER;
const OUT_SPIRAL_AT = BACK_AFTER;
const SPIRAL_OVER = 1.2;
const ZOOM_READY = LEAVE_WAIT + CAM_OVER + 0.1;
const MID_GHOST_AT = LEAVE_WAIT;
const MID_READ_AT = MID_GHOST_AT + 0.6;
const MID_WALK_AT = MID_READ_AT + 0.6;
const MID_TRACE_AT = MID_WALK_AT + 0.8;
const FOUR_PROBE_AT = [LEAVE_WAIT, LEAVE_WAIT + 0.4, LEAVE_WAIT + 0.8, LEAVE_WAIT + 1.2];
const LAST_PROBE = FOUR_PROBE_AT.length - 1;
const FOUR_WALK_AT = LEAVE_WAIT + 1.6;
const FOUR_TRACE_AT = FOUR_WALK_AT + 0.8;
const PULL_B_AT = ZOOM_READY + GROW_OVER;
const PULL_NAMES_AT = PULL_B_AT + GROW_OVER;
const TILT_AT = 0.8;
const TILT_OVER = 1.2;
const ANSWER_AT = TILT_AT + TILT_OVER;
// the three small pictures: the third grows to the field
const WHY_AT = 2.5;
const WHY_GROW_OVER = 1.6;

// the table and the bars
const THIRD = FIRST * 4;
const ERR_DIGITS = 0;
const FACTOR_DIGITS = 1;
const FULL = 40;
const LEAST_BAR = 0.8;
const NUM_LIFT = 3.5;
// where the names of the axes stand against the ends of their axes
const AXIS_NAME_LIFT = 5;
const AXIS_NAME_SIDE = 3;
const AXIS_NAME_DROP = 4;
const KEY_LEN = 4;
const KEY_GAP = 5.5;
// the bands of the time of the count: their thickness in pixels and the least length
const BAND_W = 16;
const LEAST_BAND = 1.5;
// the small sketches: line weight, and the shapes in a unit square
const SKETCH_W = 2;
const HALF = 0.5;
const ARC_N = 12;
const PARABOLA = 4;
const ARC_FOOT = 0.15;
const ARC_RISE = 0.6;
const BUMPS: Point[] = [[-1, 0.7], [0, 1], [1, 0.7]];
const CLOUDS: [number, number, number][] = [[0.36, 0.64, 0.13], [0.64, 0.34, 0.11]];

type Row = 0 | 1 | 2;
const ROWS: Row[] = [0, 1, 2];
const COLOUR = [() => TWO, () => SKY, () => ONE];
const NAMES = [() => L("Euler"), () => L("Midpoint"), () => L("Runge-Kutta")];
const CALC = ["2", "2×2", "2×2×2×2"];

const rule = oscillator(0, 1);
const slope = (p: Point): Point => {
  const [a, b] = rule(p, 0);
  return [a, b];
};
const along = (p: Point, dir: Point, k: number): Point => [p[0] + dir[0] * k, p[1] + dir[1] * k];
const H = TURN / COARSE;
const P0: Point = [1, 0];
const circleAt = (angle: number): Point => [Math.cos(angle), -Math.sin(angle)];
const CIRCLE: Point[] = Array.from({ length: CIRCLE_N + 1 }, (_, i) => circleAt((TURN * i) / CIRCLE_N));
const SPIRAL = rowOf("euler", COARSE).trail;
const MIDWAY = rowOf("midpoint", COARSE).trail;
const FOURWAY = rowOf("rk4", COARSE).trail;
const onTrail = (pts: Point[], k: number): Point => {
  const i = Math.min(pts.length - 2, Math.max(0, Math.floor(k)));
  return lerpPoint(pts[i], pts[i + 1], Math.min(1, Math.max(0, k - i)));
};
const SPIRAL_END = SPIRAL[SPIRAL.length - 1];
const SWING_END = Math.hypot(SPIRAL_END[0], SPIRAL_END[1]);
const EXTENT = [...SPIRAL, ...CIRCLE];

const AIM_START = 2;
const EULER_READS = readsOf("euler");
const RK_READS = readsOf("rk4");
const EULER_TOTAL = totalReads("euler", AIMS[AIM_START]);
const RK_TOTAL = totalReads("rk4", AIMS[AIM_START]);
const RATIO = EULER_TOTAL / RK_TOTAL;

// the camera: the state (cx, cy) stands at the stage point (ox, oy), zoom stage units to one unit of state, and the plane tilted back by tilt;
// the box is the part of the stage the plane is drawn in, and a line is cut at its edge
type View = { cx: number; cy: number; zoom: number; ox: number; oy: number; tilt: number; bx0: number; by0: number; bx1: number; by1: number };
const VIEW_PROPS = ["cx", "cy", "zoom", "ox", "oy", "tilt", "bx0", "by0", "bx1", "by1"] as const;
type ViewProp = (typeof VIEW_PROPS)[number];
type Camera = Pick<View, "cx" | "cy" | "zoom" | "ox" | "oy" | "tilt">;
const toStage = (v: Camera, p: Point): Point => [v.ox + (p[0] - v.cx) * v.zoom, v.oy + (p[1] - v.cy) * v.zoom * Math.cos(v.tilt)];
const boxOf = (v: Pick<View, "bx0" | "by0" | "bx1" | "by1">): Box => ({ x0: v.bx0, y0: v.by0, x1: v.bx1, y1: v.by1 });
const boxProps = (b: Box) => ({ bx0: b.x0, by0: b.y0, bx1: b.x1, by1: b.y1 });
const boxPose = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });

/** the part of a segment inside a box, or nothing */
function clipSegment(p: Point, q: Point, b: Box): [Point, Point] | null {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  let lo = 0;
  let hi = 1;
  for (const [a, c] of [[-dx, p[0] - b.x0], [dx, b.x1 - p[0]], [-dy, p[1] - b.y0], [dy, b.y1 - p[1]]]) {
    if (a === 0) {
      if (c < 0) return null;
      continue;
    }
    const r = c / a;
    if (a < 0) lo = Math.max(lo, r);
    else hi = Math.min(hi, r);
    if (lo > hi) return null;
  }
  return [[p[0] + dx * lo, p[1] + dy * lo], [p[0] + dx * hi, p[1] + dy * hi]];
}

/** the runs of a line that lie inside a box: a line is cut at the edge of the box, not drawn past it */
function clipRuns(pts: Point[], b: Box): Point[][] {
  const runs: Point[][] = [];
  let run: Point[] = [];
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const cut = clipSegment(pts[i], pts[i + 1], b);
    if (!cut) {
      if (run.length) runs.push(run);
      run = [];
      continue;
    }
    const tail = run[run.length - 1];
    if (!tail || Math.hypot(tail[0] - cut[0][0], tail[1] - cut[0][1]) > EPS) {
      if (run.length) runs.push(run);
      run = [cut[0]];
    }
    run.push(cut[1]);
  }
  if (run.length) runs.push(run);
  return runs;
}

const holds = (b: Box, p: Point) => p[0] >= b.x0 && p[0] <= b.x1 && p[1] >= b.y0 && p[1] <= b.y1;

const lineOf = (ctx: Ctx, pts: Point[], colour: string, weight: number) => {
  if (pts.length > 1) sLine(ctx.pen, ctx.st, pts, colour, weight);
};
/** draw lines inside a box */
const strokeAll = (ctx: Ctx, parts: Point[][], b: Box, colour: string, weight: number) => {
  for (const pts of parts) for (const run of clipRuns(pts, b)) lineOf(ctx, run, colour, weight);
};
/** what a label keeps clear of on lines inside a box */
const marksOf = (parts: Point[][], b: Box, r: number): Mark[] => parts.flatMap((pts) => clipRuns(pts, b).map((run) => ({ pts: run, r })));
const dashed = (ctx: Ctx, draw: () => void) => {
  ctx.pen.ctx.setLineDash(DASH);
  draw();
  ctx.pen.ctx.setLineDash([]);
};

/** the shaft and the two strokes of the head of an arrow, on the stage, from a state point along a direction for some pieces */
function arrowOf(v: Camera, from: Point, dir: Point, pieces: number, head = HEAD): Point[][] {
  const a = toStage(v, from);
  const b = toStage(v, along(from, dir, pieces * H));
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const heads = [-1, 1].map((side): Point[] => {
    const t = angle + Math.PI + side * HEAD_ANGLE;
    return [b, [b[0] + Math.cos(t) * head, b[1] + Math.sin(t) * head]];
  });
  return pieces > 0 ? [[a, b], ...heads] : [];
}

const [FX0, FX1] = [Math.min(...EXTENT.map((q) => q[0])) - FRAME_PAD, Math.max(...EXTENT.map((q) => q[0])) + FRAME_PAD];
const [FY0, FY1] = [Math.min(...EXTENT.map((q) => q[1])) - FRAME_PAD, Math.max(...EXTENT.map((q) => q[1])) + FRAME_PAD];
/** the outline of the plane of the state, which shows its tilt */
const FRAME: Point[] = [[FX0, FY0], [FX1, FY0], [FX1, FY1], [FX0, FY1], [FX0, FY0]];

type PlaneProp = ViewProp | "x" | "y";
type Placed = Record<PlaneProp, number>;

const loopLines = (p: Placed) => ({
  frame: p.tilt > 0 ? [FRAME.map((q) => toStage(p, q))] : [],
  circle: [CIRCLE.map((q) => toStage(p, q))],
});
const loop: CustomItem<PlaneProp> = {
  kind: "custom",
  props: [...VIEW_PROPS, "x", "y"],
  draw: (ctx, p: Placed) => {
    const [b, lines, start] = [boxOf(p), loopLines(p), toStage(p, P0)];
    strokeAll(ctx, lines.frame, b, MUTED, THIN);
    strokeAll(ctx, lines.circle, b, MUTED, LOOP_W);
    if (holds(b, start)) sRing(ctx.pen, ctx.st, start[0], start[1], RING_R, INK, THIN);
  },
  marks: (ctx, p: Placed) => {
    const [b, lines, start] = [boxOf(p), loopLines(p), toStage(p, P0)];
    return [...marksOf(lines.frame, b, half(ctx.st, THIN)), ...marksOf(lines.circle, b, half(ctx.st, LOOP_W)), ...(holds(b, start) ? [{ pts: [start], r: RING_R + half(ctx.st, THIN) }] : [])];
  },
};

/** a path drawn from its start by a share of its length */
function traceOf(pts: Point[], colour: () => string, weight = PATH_W): CustomItem<PlaneProp | "draw"> {
  const drawn = (p: Record<PlaneProp | "draw", number>): Point[][] => (p.draw > 0 ? [partOf(pts, p.draw).map((q) => toStage(p, q))] : []);
  return {
    kind: "custom",
    props: [...VIEW_PROPS, "draw", "x", "y"],
    draw: (ctx, p) => strokeAll(ctx, drawn(p), boxOf(p), colour(), weight),
    marks: (ctx, p) => marksOf(drawn(p), boxOf(p), half(ctx.st, weight)),
  };
}

// the first piece of Euler's path: a short piece of direction that grows to the whole piece, and the direction at its end
const E1 = along(P0, slope(P0), H);
const pieceLines = (p: Record<PlaneProp | "len" | "next", number>): Point[][] => [
  [toStage(p, P0), toStage(p, along(P0, slope(P0), p.len * H))],
  p.next > 0 ? [toStage(p, E1), toStage(p, along(E1, slope(E1), p.next * SHORT * H))] : [],
];
const euler1: CustomItem<PlaneProp | "len" | "next"> = {
  kind: "custom",
  props: [...VIEW_PROPS, "len", "next", "x", "y"],
  draw: (ctx, p) => {
    const [first, second] = pieceLines(p);
    strokeAll(ctx, [first], boxOf(p), TWO, PIECE_W);
    strokeAll(ctx, [second], boxOf(p), TWO, PATH_W);
  },
  marks: (ctx, p) => marksOf(pieceLines(p), boxOf(p), half(ctx.st, PIECE_W)),
};

// the cause on one piece: the piece of Euler's path where the pull at the start and at the end differ most, as the data give it
const pullGap = (i: number) => Math.hypot(slope(SPIRAL[i + 1])[0] - slope(SPIRAL[i])[0], slope(SPIRAL[i + 1])[1] - slope(SPIRAL[i])[1]);
const NEAR_AT = SPIRAL.slice(0, -1).reduce((best, _, i) => (pullGap(i) > pullGap(best) + EPS ? i : best), 0);
const NEAR_ENDS: [Point, Point] = [SPIRAL[NEAR_AT], SPIRAL[NEAR_AT + 1]];
// each arrow stands off the piece along the line from the middle of the loop, the first inward and the second outward, and a thin line joins it to the place of the weight
const PULL_SIDES = [-PULL_OFF, PULL_OFF];
const pullBase = (q: Point, side: number): Point => along(q, q, side * H);
const pullTip = (q: Point, side: number): Point => along(pullBase(q, side), slope(q), PULL_PIECES * H);
const PULLS = NEAR_ENDS.map((q, i) => ({ from: q, base: pullBase(q, PULL_SIDES[i]), tip: pullTip(q, PULL_SIDES[i]) }));
const NEAR_POINTS: Point[] = PULLS.flatMap((s) => [s.from, s.base, s.tip]);
type PullProp = PlaneProp | "a" | "b";
const pullLines = (p: Record<PullProp, number>) => {
  const shares = [p.a, p.b];
  return {
    piece: [NEAR_ENDS.map((q) => toStage(p, q))],
    joins: PULLS.flatMap((s, i) => (shares[i] > 0 ? [[toStage(p, s.from), toStage(p, s.base)]] : [])),
    arrows: PULLS.map((s, i) => arrowOf(p, s.base, slope(s.from), PULL_PIECES * shares[i], PULL_HEAD)),
  };
};
const PULL_COLOURS = [() => INK, () => ONE];
const pulls: CustomItem<PullProp> = {
  kind: "custom",
  props: [...VIEW_PROPS, "a", "b", "x", "y"],
  draw: (ctx, p) => {
    const [lines, b] = [pullLines(p), boxOf(p)];
    strokeAll(ctx, lines.piece, b, TWO, PIECE_W);
    strokeAll(ctx, lines.joins, b, MUTED, THIN);
    lines.arrows.forEach((arrow, i) => strokeAll(ctx, arrow, b, PULL_COLOURS[i](), PULL_W));
  },
  marks: (ctx, p) => {
    const lines = pullLines(p);
    return [...marksOf([...lines.piece, ...lines.joins], boxOf(p), half(ctx.st, PIECE_W)), ...marksOf(lines.arrows.flat(), boxOf(p), half(ctx.st, PULL_W))];
  },
};

// the midpoint method looked at closely: half a piece ahead, the direction read there, then the whole piece
const MID_AT = along(P0, slope(P0), H / 2);
const MID_AHEAD = slope(MID_AT);
const MID_END = along(P0, MID_AHEAD, H);
type MidProp = PlaneProp | "ghost" | "read" | "walk";
const midLines = (p: Record<MidProp, number>) => ({
  ghost: p.ghost > 0 ? [[toStage(p, P0), toStage(p, lerpPoint(P0, MID_AT, p.ghost))]] : [],
  arrow: arrowOf(p, MID_AT, MID_AHEAD, ARROW_PIECES * p.read),
  walk: p.walk > 0 ? [[toStage(p, P0), toStage(p, lerpPoint(P0, MID_END, p.walk))]] : [],
});
const midClose: CustomItem<MidProp> = {
  kind: "custom",
  props: [...VIEW_PROPS, "ghost", "read", "walk", "x", "y"],
  draw: (ctx, p) => {
    const [lines, b] = [midLines(p), boxOf(p)];
    dashed(ctx, () => strokeAll(ctx, lines.ghost, b, SKY, PIECE_W));
    strokeAll(ctx, lines.arrow, b, SKY, PATH_W);
    strokeAll(ctx, lines.walk, b, SKY, PIECE_W);
  },
  marks: (ctx, p) => {
    const lines = midLines(p);
    return marksOf([...lines.ghost, ...lines.walk, ...lines.arrow], boxOf(p), half(ctx.st, PIECE_W));
  },
};

// the Runge-Kutta method looked at closely: the direction read at four places, then the piece along their average
const K1 = slope(P0);
const Q2 = along(P0, K1, H / 2);
const K2 = slope(Q2);
const Q3 = along(P0, K2, H / 2);
const K3 = slope(Q3);
const Q4 = along(P0, K3, H);
const K4 = slope(Q4);
const PROBES: [Point, Point][] = [[P0, K1], [Q2, K2], [Q3, K3], [Q4, K4]];
const MEAN: Point = [(K1[0] + 2 * K2[0] + 2 * K3[0] + K4[0]) / 6, (K1[1] + 2 * K2[1] + 2 * K3[1] + K4[1]) / 6];
const FOUR_END = along(P0, MEAN, H);
type FourProp = PlaneProp | "p1" | "p2" | "p3" | "p4" | "walk";
const FOUR_SHARES = ["p1", "p2", "p3", "p4"] as const;
const fourLines = (p: Record<FourProp, number>) => ({
  arrows: PROBES.flatMap(([at, k], i) => arrowOf(p, at, k, ARROW_PIECES * p[FOUR_SHARES[i]])),
  walk: p.walk > 0 ? [[toStage(p, P0), toStage(p, lerpPoint(P0, FOUR_END, p.walk))]] : [],
});
const fourClose: CustomItem<FourProp> = {
  kind: "custom",
  props: [...VIEW_PROPS, "p1", "p2", "p3", "p4", "walk", "x", "y"],
  draw: (ctx, p) => {
    const [lines, b] = [fourLines(p), boxOf(p)];
    strokeAll(ctx, lines.arrows, b, ONE, PATH_W);
    strokeAll(ctx, lines.walk, b, ONE, PIECE_W);
  },
  marks: (ctx, p) => {
    const lines = fourLines(p);
    return marksOf([...lines.walk, ...lines.arrows], boxOf(p), half(ctx.st, PIECE_W));
  },
};

// the point of the state on the plane: one turn is a share of 1 of the way round
type SwingProp = PlaneProp | "turn";
const orbitAt = (turn: number): Point => circleAt(TURN * turn);
const spiralAt = (turn: number): Point => onTrail(SPIRAL, turn * COARSE);
const pointOf = (at: (turn: number) => Point): CustomItem<SwingProp> => ({
  kind: "custom",
  props: [...VIEW_PROPS, "turn", "x", "y"],
  draw: (ctx, p) => {
    const dot = toStage(p, at(p.turn));
    if (holds(boxOf(p), dot)) sDot(ctx.pen, ctx.st, dot[0], dot[1], DOT_PX, INK);
  },
  marks: (ctx, p) => {
    const dot = toStage(p, at(p.turn));
    return holds(boxOf(p), dot) ? [{ pts: [dot], r: DOT_PX / ctx.st.unit }] : [];
  },
});

// the weight on its spring: wall at wx, floor to fx, the weight's rest place and how far a unit of the state moves it
type CoilProp = "wx" | "fx" | "y" | "h" | "rest" | "k" | "pos" | "size";
const COIL_PROPS = ["wx", "fx", "y", "h", "rest", "k", "pos", "size"] as const;
const coilOf = (): CustomItem<CoilProp> => ({
  kind: "custom",
  props: COIL_PROPS,
  draw: ({ pen, st }, p) => {
    const tall = p.size * WEIGHT_SHAPE;
    const left = p.rest + p.k * p.pos - p.size / 2;
    const [lead, wave] = [p.size * LEAD_SHAPE, p.size * COIL_SHAPE];
    sLine(pen, st, [[p.wx, p.y - p.h], [p.wx, p.y + p.h]], MUTED, LOOP_W);
    sLine(pen, st, [[p.wx, p.y - tall / 2], [p.fx, p.y - tall / 2]], MUTED, THIN);
    const coil: Point[] = [[p.wx, p.y]];
    const [from, to] = [p.wx + lead, left - lead];
    for (let i = 1; i < COILS * 2; i += 1) coil.push([lerp(from, to, i / (COILS * 2)), p.y + (i % 2 === 1 ? wave : -wave)]);
    coil.push([to, p.y], [left, p.y]);
    sLine(pen, st, coil, INK, THIN);
    sBox(pen, st, left, p.y - tall / 2, left + p.size, p.y + tall / 2, GROUND);
    sFrame(pen, st, left, p.y - tall / 2, left + p.size, p.y + tall / 2, INK, LOOP_W);
  },
  marks: (_ctx, p) => {
    const reach = Math.max(p.h, (p.size * WEIGHT_SHAPE) / 2);
    return [{ box: { x0: p.wx, y0: p.y - reach, x1: p.fx, y1: p.y + reach } }];
  },
});

// small sketches in a box, drawn from shapes in a unit square, kept square in the box
type BoxProp = "x0" | "y0" | "x1" | "y1";
const ARC: Point[] = Array.from({ length: ARC_N + 1 }, (_, i): Point => {
  const u = i / ARC_N;
  return [u, ARC_FOOT + ARC_RISE * PARABOLA * u * (1 - u)];
});
const BALL: Point = [HALF, ARC_FOOT + ARC_RISE];
const cloudOf = ([cx, cy, r]: [number, number, number]): Point[][] => [
  [[cx + (BUMPS[0][0] - BUMPS[0][1]) * r, cy], [cx + (BUMPS[2][0] + BUMPS[2][1]) * r, cy]],
  ...BUMPS.map(([off, rad]) => Array.from({ length: ARC_N + 1 }, (_, i): Point => [cx + off * r + rad * r * Math.cos((Math.PI * i) / ARC_N), cy + rad * r * Math.sin((Math.PI * i) / ARC_N)])),
];
const sketchOf = (shapes: Point[][], ball?: Point): CustomItem<BoxProp> => {
  const placed = (p: Record<BoxProp, number>, q: Point): Point => {
    const side = Math.min(p.x1 - p.x0, p.y1 - p.y0);
    return [(p.x0 + p.x1) / 2 + (q[0] - HALF) * side, (p.y0 + p.y1) / 2 + (q[1] - HALF) * side];
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: (ctx, p) => {
      for (const shape of shapes) lineOf(ctx, shape.map((q) => placed(p, q)), INK, SKETCH_W);
      if (ball) {
        const at = placed(p, ball);
        sDot(ctx.pen, ctx.st, at[0], at[1], DOT_PX, ONE);
      }
    },
    marks: (ctx, p) => [...shapes.map((shape) => ({ pts: shape.map((q) => placed(p, q)), r: half(ctx.st, SKETCH_W) })), ...(ball ? [{ pts: [placed(p, ball)], r: DOT_PX / ctx.st.unit }] : [])],
  };
};

const rowsOf = <P extends string, I extends Item>(prefix: P, make: (row: Row) => I) =>
  Object.fromEntries(ROWS.map((r) => [`${prefix}${r}`, make(r)])) as Record<`${P}${Row}`, I>;
const rowPose = <P extends string, V>(prefix: P, make: (row: Row) => V) => Object.fromEntries(ROWS.map((r) => [`${prefix}${r}`, make(r)])) as Partial<Record<`${P}${Row}`, V>>;

const errorText = (v: number) => v.toExponential(ERR_DIGITS);
const factorText = (v: number) => `÷${v.toFixed(0)}`;
const countText = (v: number) => num(v);
const orderText = (v: number) => String(Math.round(v));
const saying = (text: () => string) => () => text();
const partsText = (reads: number) => (v: number) => L("Pieces: {{n}} × {{k}}", { n: num(v), k: reads });
const ratioText = (v: number) => L("{{n}} times shorter", { n: num(Math.round(v)) });

const probeSides = [["right", "right below", "right above"],["right", "right below", "right above"], ["left", "left above", "left below"], ["left below", "left", "below"]] as const;

const items = {
  // the three small pictures
  cardA: frameOf(() => MUTED, LOOP_W),
  cardB: frameOf(() => MUTED, LOOP_W),
  cardC: frameOf(() => MUTED, LOOP_W),
  skBall: sketchOf([ARC], BALL),
  skCloud: sketchOf(CLOUDS.flatMap(cloudOf)),
  coilW: coilOf(),
  lblBall: labelOf(() => INK, "center"),
  lblCloud: labelOf(() => INK, "center"),
  lblSpring: labelOf(() => INK, "center"),
  // the plane
  // each step that does not move the picture of the step before has pictures of its own, so a camera never sweeps under the texts that are leaving
  loop,
  loopO: loop,
  loopOZ: loop,
  loopB: loop,
  loopC: loop,
  loopD: loop,
  loopZ: loop,
  spiralO: traceOf(SPIRAL, () => TWO),
  spiralB: traceOf(SPIRAL, () => TWO),
  spiralC: traceOf(SPIRAL, () => TWO),
  spiralD: traceOf(SPIRAL, () => TWO),
  midTrace: traceOf(MIDWAY, () => SKY, WIDE_PATH_W),
  midTraceD: traceOf(MIDWAY, () => SKY, WIDE_PATH_W),
  fourTrace: traceOf(FOURWAY, () => ONE),
  fourTraceD: traceOf(FOURWAY, () => ONE),
  euler1,
  euler1O: euler1,
  euler1Z: euler1,
  euler1C: euler1,
  midClose,
  fourClose,
  pulls,
  orbit: pointOf(orbitAt),
  swung: pointOf(spiralAt),
  coilO: coilOf(),
  coilS: coilOf(),
  axX: segmentOf(() => MUTED, THIN),
  axY: segmentOf(() => MUTED, THIN),
  lblPos: labelOf(() => MUTED, "right"),
  lblSpeed: labelOf(() => MUTED, "left"),
  lblState: labelOf(() => INK, "center", { of: "orbit" }),
  lblDir: labelOf(() => INK, "center", { of: "euler1", sides: ["right below", "right", "below"] }),
  // the close views
  gap: segmentOf(() => INK, PIECE_W),
  lblGap: labelOf(() => INK, "center", { of: "gap", sides: ["left", "above", "below", "right", "right above", "right below"] }),
  gapSet: { kind: "group", members: ["gap", "lblGap"] } as Item,
  pullA: dotOf(() => INK),
  pullB: dotOf(() => ONE),
  lblPullA: labelOf(() => INK, "center", { of: "pullA", sides: ["below", "left below", "left", "left above"] }),
  lblPullB: labelOf(() => INK, "center", { of: "pullB", sides: ["right", "right below", "right above", "below"] }),
  pullSet: { kind: "group", members: ["pullA", "pullB", "lblPullA", "lblPullB"] } as Item,
  halfDot: dotOf(() => SKY),
  lblHalf: labelOf(() => INK, "center", { of: "halfDot", sides: ["right", "right above", "right below"] }),
  midSet: { kind: "group", members: ["halfDot", "lblHalf"] } as Item,
  pr1: dotOf(() => ONE),
  pr2: dotOf(() => ONE),
  pr3: dotOf(() => ONE),
  pr4: dotOf(() => ONE),
  lp1: labelOf(() => INK, "center", { of: "pr1", sides: [...probeSides[0]] }),
  lp2: labelOf(() => INK, "center", { of: "pr2", sides: [...probeSides[1]] }),
  lp3: labelOf(() => INK, "center", { of: "pr3", sides: [...probeSides[2]] }),
  lp4: labelOf(() => INK, "center", { of: "pr4", sides: [...probeSides[3]] }),
  lblProbes: labelOf(() => INK, "left"),
  fourSet: { kind: "group", members: ["pr1", "pr2", "pr3", "pr4", "lp1", "lp2", "lp3", "lp4", "lblProbes"] } as Item,
  // the colour samples
  keyE: segmentOf(() => TWO, PATH_W),
  keyM: segmentOf(() => SKY, PATH_W),
  keyR: segmentOf(() => ONE, PATH_W),
  lblKeyE: labelOf(() => INK, "left"),
  lblKeyM: labelOf(() => INK, "left"),
  lblKeyR: labelOf(() => INK, "left"),
  // the swing of the weight, at the start and after a turn
  swingStart: numberOf(() => INK, "left", (v: number) => v.toFixed(FACTOR_DIGITS)),
  lblSwingStart: labelOf(() => MUTED, "left"),
  swingNo: numberOf(() => INK, "left", (v: number) => v.toFixed(FACTOR_DIGITS)),
  lblSwing: labelOf(() => MUTED, "left"),
  // the table
  // the words of the table are numbers of the engine too, so a word that is on its way out does not count as a label that covers what comes in
  hdrUnit: numberOf(() => MUTED, "left", saying(() => L("Pieces a turn"))),
  hdrA: numberOf(() => MUTED, "center", orderText),
  hdrB: numberOf(() => MUTED, "center", orderText),
  hdrD: numberOf(() => MUTED, "center", orderText),
  hdrO: numberOf(() => MUTED, "right", saying(() => L("Order"))),
  hdrK: numberOf(() => MUTED, "left", saying(() => L("Calculation"))),
  hdrErr: numberOf(() => MUTED, "center", saying(() => L("Error"))),
  hdrC: numberOf(() => MUTED, "center", saying(() => L("Smaller by"))),
  ...rowsOf("nm", (r) => numberOf(COLOUR[r], "left", saying(NAMES[r]))),
  ...rowsOf("a", () => numberOf(() => INK, "center", errorText)),
  ...rowsOf("b", () => numberOf(() => INK, "center", errorText)),
  ...rowsOf("c", () => numberOf(() => INK, "center", errorText)),
  ...rowsOf("f", () => numberOf(() => INK, "center", factorText)),
  ...rowsOf("g", () => numberOf(() => INK, "center", factorText)),
  ...rowsOf("k", () => numberOf(() => INK, "left", (v: number) => CALC[Math.round(v)])),
  ...rowsOf("o", () => numberOf(() => INK, "center", orderText)),
  // the bars of the cost, and the bands of the time
  base: segmentOf(() => MUTED, THIN),
  barE: barOf(() => TWO, LEAST_BAR),
  barR: barOf(() => ONE, LEAST_BAR),
  most: numberOf(() => INK, "center", countText),
  nE: numberOf(() => INK, "center", countText),
  nR: numberOf(() => INK, "center", countText),
  partE: numberOf(() => MUTED, "center", partsText(EULER_READS)),
  partR: numberOf(() => MUTED, "center", partsText(RK_READS)),
  nmE: labelOf(() => INK, "center"),
  nmR: labelOf(() => INK, "center"),
  title: labelOf(() => MUTED, "left"),
  aimNo: numberOf(() => INK, "left", (v: number) => L("Error at most {{e}}", { e: String(v) })),
  bandE: segmentOf(() => TWO, BAND_W),
  bandR: segmentOf(() => ONE, BAND_W),
  tmE: labelOf(() => INK, "left"),
  tmR: labelOf(() => INK, "left"),
  tE: numberOf(() => INK, "left", countText),
  tR: numberOf(() => INK, "left", countText),
  ratio: numberOf(() => INK, "center", ratioText),
  // the third axis
  zAxis: segmentOf(() => MUTED, PATH_W),
  zHead: pathOf(() => MUTED, [[-Z_HEAD_WIDE, -Z_HEAD_LEN], [0, 0], [Z_HEAD_WIDE, -Z_HEAD_LEN]], PATH_W),
  answer: labelOf(() => INK, "left"),
  lblZ: labelOf(() => MUTED, "center", { of: "zAxis", sides: ["above", "right"] }),
};
type Is = typeof items;
type CamItem = "loopO" | "loopB" | "spiralO" | "spiralB" | "euler1O" | "pulls" | "orbit" | "swung" | "loopD" | "spiralD" | "midTraceD" | "fourTraceD";

/** the cues that bring these items of the plane from a view to another over the time the camera takes; a value the two views share is left alone */
const cameraTo = (names: CamItem[], v: View, at: number, from: View): Cue<Is>[] =>
  names.flatMap((item) => VIEW_PROPS.filter((prop) => v[prop] !== from[prop]).map((prop) => ({ at, item, prop, to: v[prop], over: CAM_OVER }) as Cue<Is>));
const appear = (item: keyof Is & string, at: number): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over: SHOW_OVER }) as Cue<Is>;
const grow = (item: keyof Is & string, prop: string, to: number, at: number, over = GROW_OVER): Cue<Is> => ({ at, item, prop, to, over }) as Cue<Is>;
/** the cues that move the properties of an item from one pose to another; a value the two share is left alone */
const moveTo = (item: keyof Is & string, from: Record<string, number>, to: Record<string, number>, when: number, over: number): Cue<Is>[] =>
  Object.entries(to)
    .filter(([prop, value]) => from[prop] !== value)
    .map(([prop, value]) => grow(item, prop, value, when, over));

type Zone = { wx: number; fx: number; y: number; h: number; rest: number; size: number };
type Cols = { a: number; b: number; c: number };
/** a view of the plane that keeps the state (0, 0) at the point of the stage given and fits the extent of the paths in a box */
function fitAt(box: Box, pts: Point[], pad: number, at: Point, tilt = 0): View {
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const flat = Math.cos(tilt);
  const zoom = Math.min((at[0] - box.x0 - pad) / -x0, (box.x1 - pad - at[0]) / x1, (at[1] - box.y0 - pad) / (-y0 * flat), (box.y1 - pad - at[1]) / (y1 * flat));
  return { cx: 0, cy: 0, zoom, ox: at[0], oy: at[1], tilt, ...boxProps(box) };
}
/** a view that fits the extent of some points in a box, centred, with room kept free above the plane (the clip box is the box itself) */
function fitTo(box: Box, pts: Point[], pad: number, tilt = 0, above = 0): View {
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const flat = Math.cos(tilt);
  const zoom = Math.min((box.x1 - box.x0 - 2 * pad) / (x1 - x0), (box.y1 - box.y0 - 2 * pad - above) / ((y1 - y0) * flat));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, zoom, ox: (box.x0 + box.x1) / 2, oy: (box.y0 + box.y1 - above) / 2, tilt, ...boxProps(box) };
}
type Close = { ox: number; oy: number; tall: number };
// how far the axes of the plane reach from its centre: left, right and up and down
type Reach = { l: number; r: number; up: number; down: number };
// the layout of one stage: where each thing stands. the wide stage and the narrow stage of a phone each have one
type Lay = {
  panel: Box;
  panelI: Box;
  pad: number;
  anchor: Point;
  open: number;
  cause: Box;
  // the last step: the plane tilted back, in a box of its own on a wide stage, with the room the third axis takes above it
  tilt: { angle: number; box: Box | null; above: number };
  inset: Close & { box: Box };
  zone: Zone;
  zoneE: Zone;
  kSpring: number;
  kSwing: number;
  axes: Reach;
  axesE: Reach;
  swing: { startLabel: Point; startNo: Point; endLabel: Point; endNo: Point };
  key: { x: number[]; y: number[] };
  probes: Point;
  answer: Point;
  zLen: number;
  pull: [() => string, () => string];
  table: { nameX: number; nameY: number[]; rowY: number[]; topY: number; headY: number; unitY: number; pre: Cols; post: Cols & { d: number; e: number }; order: { c: number; k: number; o: number; ho: number; yc: number; yk: number; yo: number } };
  bars: { baseY: number; barW: number; ex: number; rx: number; x0: number; x1: number; nameY: number; partY: [number, number]; title: Point; aim: Point };
  tiny: { x0: number; full: number; ey: number; ry: number; nameDy: number; gap: number; ratio: Point };
  why: { cardA: Box; cardB: Box; cardS: Box; cardC: Box; sketchA: Box; sketchB: Box; labelA: Point; labelB: Point; labelS: Point; small: Zone; large: Zone; labelBig: Point; growAt: number; labelOver: number };
};

const WIDE_LAY: Lay = {
  panel: { x0: 40, y0: 2, x1: 128, y1: 73 },
  panelI: { x0: 40, y0: 2, x1: 128, y1: 73 },
  pad: 7,
  anchor: [80, 33],
  open: 24,
  cause: { x0: 40, y0: 6, x1: 128, y1: 70 },
  tilt: { angle: TILT_WIDE, box: { x0: 3, y0: 8, x1: 127, y1: 73 }, above: ZLEN_WIDE + Z_HEAD_LEN + NAME_ROOM },
  inset: { box: { x0: 3, y0: 9, x1: 44, y1: 52 }, ox: 12, oy: 31, tall: 36 },
  zone: { wx: 3, fx: 42, y: 38, h: 12, rest: 24, size: 14 },
  zoneE: { wx: 3, fx: 41, y: 44, h: 10, rest: 22, size: 12 },
  kSpring: 8,
  kSwing: 3,
  axes: { l: 36, r: 45, up: 38, down: 29 },
  axesE: { l: 76, r: 45, up: 38, down: 29 },
  swing: { startLabel: [3, 27], startNo: [34, 27], endLabel: [3, 19], endNo: [34, 19] },
  key: { x: [3, 3, 3], y: [71, 64, 57] },
  probes: [3, 4.5],
  answer: [3, 4.5],
  zLen: ZLEN_WIDE,
  pull: [() => L("Pull at the start"), () => L("Pull at the end")],
  table: { nameX: 3, nameY: [46, 30, 14], rowY: [46, 30, 14], topY: 60, headY: 60, unitY: 68, pre: { a: 42, b: 72, c: 102 }, post: { a: 40, b: 62, c: 82, d: 104, e: 123 }, order: { c: 54, k: 78, o: 119, ho: 127, yc: 68, yk: 60, yo: 68 } },
  bars: { baseY: 16, barW: 22, ex: 50, rx: 90, x0: 6, x1: 124, nameY: 10, partY: [4.5, 4.5], title: [3, 70], aim: [3, 64] },
  tiny: { x0: 6, full: 100, ey: 42, ry: 22, nameDy: 7, gap: 5, ratio: [65, 8] },
  why: {
    cardA: { x0: 3, y0: 41, x1: 42, y1: 72 },
    cardB: { x0: 3, y0: 5, x1: 42, y1: 36 },
    cardS: { x0: 46, y0: 5, x1: 85, y1: 36 },
    cardC: { x0: 46, y0: 5, x1: 127, y1: 72 },
    sketchA: { x0: 12, y0: 50, x1: 32, y1: 70 },
    sketchB: { x0: 12, y0: 14, x1: 32, y1: 34 },
    labelA: [22.5, 46.5],
    labelB: [22.5, 9.5],
    labelS: [65.5, 31],
    small: { wx: 49, fx: 83, y: 19, h: 6, rest: 66, size: 8 },
    large: { wx: 50, fx: 124, y: 36, h: 13, rest: 111, size: 20 },
    labelBig: [88, 66],
    growAt: WHY_AT,
    labelOver: WHY_GROW_OVER,
  },
};

const NARROW_LAY: Lay = {
  panel: { x0: 2, y0: 2, x1: 98, y1: 84 },
  panelI: { x0: 2, y0: 2, x1: 98, y1: 62 },
  pad: 6,
  anchor: [50, 32],
  open: 20,
  cause: { x0: 4, y0: 6, x1: 64, y1: 80 },
  tilt: { angle: TILT_ANGLE, box: null, above: 0 },
  inset: { box: { x0: 2, y0: 54, x1: 98, y1: 90 }, ox: 14, oy: 73, tall: 22 },
  zone: { wx: 4, fx: 96, y: 88, h: 8, rest: 50, size: 12 },
  zoneE: { wx: 4, fx: 96, y: 86, h: 5, rest: 50, size: 9 },
  kSpring: 18,
  kSwing: 11,
  axes: { l: 45, r: 45, up: 41, down: 30 },
  axesE: { l: 45, r: 45, up: 41, down: 30 },
  swing: { startLabel: [3, 74], startNo: [54, 74], endLabel: [3, 64], endNo: [54, 64] },
  key: { x: [2, 26, 56], y: [95, 95, 95] },
  probes: [55, 70],
  answer: [3, 6],
  zLen: 32,
  pull: [() => L("Pull at the start"), () => L("Pull at the end")],
  table: { nameX: 3, nameY: [58, 38, 18], rowY: [49, 29, 9], topY: 88, headY: 70, unitY: 79, pre: { a: 20, b: 50, c: 80 }, post: { a: 12, b: 32, c: 50, d: 68, e: 88 }, order: { c: 80, k: 4, o: 46, ho: 53, yc: 79, yk: 79, yo: 79 } },
  bars: { baseY: 33, barW: 22, ex: 26, rx: 62, x0: 5, x1: 95, nameY: 26, partY: [16, 6], title: [3, 95], aim: [3, 87] },
  tiny: { x0: 4, full: 68, ey: 58, ry: 36, nameDy: 9, gap: 8, ratio: [50, 18] },
  why: {
    cardA: { x0: 2, y0: 78, x1: 98, y1: 98 },
    cardB: { x0: 2, y0: 55, x1: 98, y1: 75 },
    cardS: { x0: 2, y0: 30, x1: 98, y1: 52 },
    cardC: { x0: 2, y0: 3, x1: 98, y1: 52 },
    sketchA: { x0: 75, y0: 79, x1: 93, y1: 97 },
    sketchB: { x0: 75, y0: 56, x1: 93, y1: 74 },
    labelA: [30, 88],
    labelB: [30, 65],
    labelS: [30, 41],
    small: { wx: 58, fx: 94, y: 37, h: 5, rest: 76, size: 8 },
    large: { wx: 22, fx: 94, y: 24, h: 16, rest: 67, size: 20 },
    labelBig: [50, 46],
    growAt: WHY_AT + SHOW_OVER + SHOW_OVER,
    labelOver: SHOW_OVER,
  },
};

/** the views of the plane on a stage, and where the close views put their points */
function geoOf(lay: Lay) {
  const closeUp = (c: Close, box: Box): View => ({ cx: (1 + Math.cos(H)) / 2, cy: -H / 2, zoom: c.tall / H, ox: c.ox, oy: c.oy, tilt: 0, ...boxProps(box) });
  const open: View = { cx: 0, cy: 0, zoom: lay.open, ox: lay.anchor[0], oy: lay.anchor[1], tilt: 0, ...boxProps(lay.panel) };
  const wide = fitAt(lay.panel, EXTENT, lay.pad, lay.anchor);
  const wideI = fitAt(lay.panelI, EXTENT, lay.pad, lay.anchor);
  const near = fitTo(lay.cause, NEAR_POINTS, lay.pad);
  const inset = closeUp(lay.inset, lay.inset.box);
  const [reach, sheet] = [lay.tilt.box, [...EXTENT, ...FRAME]];
  const tilted = reach ? fitTo(reach, sheet, lay.pad, lay.tilt.angle, lay.tilt.above) : fitAt(lay.panel, sheet, lay.pad, lay.anchor, lay.tilt.angle);
  const flat = reach ? fitTo(reach, sheet, lay.pad) : { ...tilted, tilt: 0 };
  const tip = toStage(open, along(P0, slope(P0), SHORT * H));
  return {
    open,
    wide,
    wideI,
    near,
    inset,
    tilted,
    flat,
    // the label of the direction piece stands at the tip of its short form, in every step, so its place never has to move
    tip: { x: tip[0], y: tip[1] },
    gapFrom: toStage(inset, E1),
    gapTo: toStage(inset, circleAt(H)),
    midHalf: toStage(inset, MID_AT),
    probeAt: PROBES.map(([place]) => toStage(inset, place)),
    pullAt: PULLS.map((s) => toStage(near, s.tip)),
    zBase: toStage(tilted, [0, 0]),
  };
}

const coilPose = (z: Zone, k: number) => ({ wx: z.wx, fx: z.fx, y: z.y, h: z.h, rest: z.rest, k, size: z.size });
const at = (p: Point) => ({ x: p[0], y: p[1] });

/** the table: its columns at the share v of the way to the extra columns of the halved piece */
function tablePose(lay: Lay, v: number) {
  const t = lay.table;
  const col = (key: keyof Cols) => lerp(t.pre[key], t.post[key], v);
  return {
    hdrUnit: { x: t.nameX, y: t.topY },
    hdrA: { x: col("a"), y: t.headY, value: FIRST },
    hdrB: { x: col("b"), y: t.headY, value: FIRST * 2 },
    hdrErr: { x: (col("a") + col("b")) / 2, y: t.unitY },
    hdrC: { x: col("c"), y: t.unitY },
    hdrD: { x: t.post.d, y: t.headY, value: THIRD, alpha: v },
    ...rowPose("a", (r) => ({ x: col("a"), y: t.rowY[r], value: rowOf(METHODS[r], FIRST).error })),
    ...rowPose("b", (r) => ({ x: col("b"), y: t.rowY[r], value: rowOf(METHODS[r], FIRST * 2).error })),
    ...rowPose("f", (r) => ({ x: col("c"), y: t.rowY[r], value: factorOf(METHODS[r], 0) })),
    ...rowPose("c", (r) => ({ x: t.post.d, y: t.rowY[r], value: rowOf(METHODS[r], THIRD).error, alpha: v })),
    ...rowPose("g", (r) => ({ x: t.post.e, y: t.rowY[r], value: factorOf(METHODS[r], 1), alpha: v })),
  };
}

/** the bars of the cost: their heights follow the accuracy asked for, and the counts are read back from the heights */
function costPose(lay: Lay, index: number) {
  const aim = AIMS[Math.round(index)];
  const [euler, rk] = [totalReads("euler", aim), totalReads("rk4", aim)];
  return {
    most: { value: euler },
    barR: { x: lay.bars.rx, base: lay.bars.baseY, width: lay.bars.barW, height: (FULL * rk) / euler },
    aimNo: { x: lay.bars.aim[0], y: lay.bars.aim[1], value: aim },
  };
}

/**
 * a step whose items come in after the items of the step before have gone, so nothing new stands on an item that is
 * leaving: each named item is hidden in the pose and shown by a cue. with no names, every item of the pose that has no
 * opacity of its own is meant
 */
function entering(step: Step<Is>, names?: (keyof Is & string)[]): Step<Is> {
  const pose = { ...step.pose } as Record<string, Record<string, number | string | undefined> | undefined>;
  const cues: Cue<Is>[] = [...(step.cues ?? [])];
  const own = (name: string) => pose[name]?.alpha;
  for (const name of names ?? Object.keys(pose).filter((n) => own(n) === undefined)) {
    pose[name] = { ...pose[name], alpha: 0 };
    cues.push({ at: ENTER_AT, item: name, prop: "alpha", to: 1, over: SHOW_OVER } as Cue<Is>);
  }
  return { ...step, pose: pose as Pose<Is>, cues };
}

/** the steps of the story on one stage */
function stepsOf(lay: Lay): Step<Is>[] {
  const g = geoOf(lay);
  const { open, wide, wideI, near, inset, tilted, flat, probeAt } = g;
  const [t, b, w] = [lay.table, lay.bars, lay.why];
  /** the two axes of the plane through the point of a view, and their names at the ends */
  const [ox, oy] = lay.anchor;
  const axesOf = (a: Reach) => ({
    axX: { x0: ox - a.l, y0: oy, x1: ox + a.r, y1: oy },
    axY: { x0: ox, y0: oy - a.down, x1: ox, y1: oy + a.up },
    lblPos: { x: ox + a.r, y: oy + AXIS_NAME_LIFT, text: L("Position") },
    lblSpeed: { x: ox + AXIS_NAME_SIDE, y: oy + a.up - AXIS_NAME_DROP, text: L("Speed") },
  });
  const axes = axesOf(lay.axes);
  const axesE = axesOf(lay.axesE);
  /** the colour sample of a row of the key: a short line and the name of the method beside it */
  const keyOf = (row: Row, alpha?: number) => ({
    seg: { x0: lay.key.x[row], y0: lay.key.y[row], x1: lay.key.x[row] + KEY_LEN, y1: lay.key.y[row], ...(alpha === undefined ? {} : { alpha }) },
    lbl: { x: lay.key.x[row] + KEY_GAP, y: lay.key.y[row], text: NAMES[row](), ...(alpha === undefined ? {} : { alpha }) },
  });
  const keyE = (alpha?: number) => ({ keyE: keyOf(0, alpha).seg, lblKeyE: keyOf(0, alpha).lbl });
  const keyM = (alpha?: number) => ({ keyM: keyOf(1, alpha).seg, lblKeyM: keyOf(1, alpha).lbl });
  const keyR = (alpha?: number) => ({ keyR: keyOf(2, alpha).seg, lblKeyR: keyOf(2, alpha).lbl });
  const rowName = rowPose("nm", (r) => ({ x: t.nameX, y: t.nameY[r] }));
  const orderColumns = {
    hdrO: { x: t.order.ho, y: t.order.yo },
    hdrK: { x: t.order.k, y: t.order.yk },
    hdrC: { x: t.order.c, y: t.order.yc },
    ...rowPose("f", (r) => ({ x: t.order.c, y: t.rowY[r], value: factorOf(METHODS[r], 0) })),
    ...rowPose("k", (r) => ({ x: t.order.k, y: t.rowY[r], value: r })),
    ...rowPose("o", (r) => ({ x: t.order.o, y: t.rowY[r], value: Math.round(orderOf(METHODS[r])) })),
  };
  const lenR = Math.max(lay.tiny.full / RATIO, LEAST_BAND);
  const bands = lay.tiny;

  return [
    entering({
      id: "why",
      pose: {
        cardA: boxPose(w.cardA),
        cardB: boxPose(w.cardB),
        cardC: boxPose(w.cardS),
        skBall: boxPose(w.sketchA),
        skCloud: boxPose(w.sketchB),
        coilW: coilPose(w.small, 0),
        lblBall: { ...at(w.labelA), text: L("Ball") },
        lblCloud: { ...at(w.labelB), text: L("Clouds") },
        lblSpring: { ...at(w.labelS), text: L("Weight") },
      },
      cues: [
        ...moveTo("lblSpring", at(w.labelS), at(w.labelBig), WHY_AT, w.labelOver),
        ...moveTo("cardC", boxPose(w.cardS), boxPose(w.cardC), w.growAt, WHY_GROW_OVER),
        ...moveTo("coilW", coilPose(w.small, 0), coilPose(w.large, 0), w.growAt, WHY_GROW_OVER),
      ],
    }),
    entering({
      id: "spring",
      pose: {
        loop: { ...open, x: 0, y: 0 },
        ...axes,
        orbit: { ...open, turn: 0 },
        lblState: { text: L("State") },
        coilO: coilPose(lay.zone, lay.kSpring),
      },
      cues: [grow("orbit", "turn", 2, BEGIN, PERIOD * 2)],
    }),
    entering(
      {
        id: "euler",
        pose: {
          loop: { ...open, x: 0, y: 0 },
          ...axesE,
          euler1: { ...open, len: SHORT, next: 0, ...g.tip },
          lblDir: { text: L("Direction") },
        },
        acts: ["piece"],
      },
      ["euler1", "lblDir", "lblPos", "lblSpeed"],
    ),
    entering(
      {
        id: "outward",
        pose: {
          loopO: { ...open, x: 0, y: 0 },
          euler1O: { ...open, len: 1, next: 0, ...g.tip },
          spiralO: { ...open, draw: 0, x: 0, y: 0 },
          loopOZ: { ...inset, x: 0, y: 0 },
          euler1Z: { ...inset, len: 1, next: 0, x: 0, y: 0 },
          gap: { x0: g.gapFrom[0], y0: g.gapFrom[1], x1: g.gapTo[0], y1: g.gapTo[1] },
          lblGap: { text: L("Error") },
          gapSet: { alpha: 0 },
          ...keyE(0),
        },
        cues: [
          ...cameraTo(["loopO", "euler1O", "spiralO"], wideI, LEAVE_WAIT, open),
          appear("gapSet", OUT_GAP_AT),
          grow("spiralO", "draw", 1, OUT_SPIRAL_AT, SPIRAL_OVER),
          appear("keyE", OUT_GAP_AT),
          appear("lblKeyE", OUT_GAP_AT),
        ],
      },
      ["loopO", "euler1O", "spiralO", "loopOZ", "euler1Z"],
    ),
    entering(
      {
        id: "cause",
        pose: {
          loopB: { ...wide, x: 0, y: 0 },
          spiralB: { ...wide, draw: 1, x: 0, y: 0 },
          pulls: { ...wide, a: 0, b: 0, x: 0, y: 0, alpha: 0 },
          pullA: { x: g.pullAt[0][0], y: g.pullAt[0][1], size: PROBE_PX },
          pullB: { x: g.pullAt[1][0], y: g.pullAt[1][1], size: PROBE_PX },
          lblPullA: { text: lay.pull[0]() },
          lblPullB: { text: lay.pull[1]() },
          pullSet: { alpha: 0 },
          ...keyE(),
        },
        cues: [
          ...cameraTo(["loopB", "spiralB", "pulls"], near, LEAVE_WAIT, wide),
          appear("pulls", ZOOM_READY),
          grow("pulls", "a", 1, ZOOM_READY),
          grow("pulls", "b", 1, PULL_B_AT),
          appear("pullSet", PULL_NAMES_AT),
        ],
      },
      ["loopB", "spiralB"],
    ),
    entering(
      {
        id: "energy",
        pose: {
          loopC: { ...wideI, x: 0, y: 0 },
          spiralC: { ...wideI, draw: 1, x: 0, y: 0 },
          swung: { ...wideI, turn: 0 },
          coilS: coilPose(lay.zoneE, lay.kSwing),
          swingStart: { ...at(lay.swing.startNo), value: 1 },
          lblSwingStart: { ...at(lay.swing.startLabel), text: L("Swing at the start") },
          swingNo: { ...at(lay.swing.endNo), value: SWING_END, alpha: 0 },
          lblSwing: { ...at(lay.swing.endLabel), text: L("Swing after a turn"), alpha: 0 },
          ...keyE(),
        },
        cues: [
          grow("swung", "turn", 1, BEGIN, PERIOD),
          appear("swingNo", BEGIN + PERIOD),
          appear("lblSwing", BEGIN + PERIOD),
        ],
      },
      ["loopC", "spiralC", "swung", "coilS", "swingStart", "lblSwingStart"],
    ),
    {
      id: "midpoint",
      pose: {
        loopC: { ...wideI, x: 0, y: 0 },
        spiralC: { ...wideI, draw: 1, x: 0, y: 0 },
        euler1C: { ...wideI, len: 1, next: 0, ...g.tip, alpha: EULER_DIM },
        loopZ: { ...inset, x: 0, y: 0, alpha: 0 },
        midClose: { ...inset, ghost: 0, read: 0, walk: 0, x: 0, y: 0, alpha: 0 },
        midTrace: { ...wideI, draw: 0, x: 0, y: 0 },
        halfDot: { x: g.midHalf[0], y: g.midHalf[1], size: PROBE_PX },
        lblHalf: { text: L("Half a piece") },
        midSet: { alpha: 0 },
        ...keyE(),
        ...keyM(0),
      },
      cues: [
        appear("loopZ", MID_GHOST_AT),
        appear("midClose", MID_GHOST_AT),
        appear("midSet", MID_GHOST_AT),
        grow("midClose", "ghost", 1, MID_GHOST_AT),
        grow("midClose", "read", 1, MID_READ_AT),
        grow("midClose", "walk", 1, MID_WALK_AT),
        grow("midTrace", "draw", 1, MID_TRACE_AT, SPIRAL_OVER),
        appear("keyM", MID_GHOST_AT),
        appear("lblKeyM", MID_GHOST_AT),
      ],
    },
    {
      id: "four",
      pose: {
        loopC: { ...wideI, x: 0, y: 0 },
        loopZ: { ...inset, x: 0, y: 0 },
        spiralC: { ...wideI, draw: 1, x: 0, y: 0 },
        midTrace: { ...wideI, draw: 1, x: 0, y: 0 },
        euler1C: { ...wideI, len: 1, next: 0, ...g.tip, alpha: EULER_DIM },
        fourClose: { ...inset, p1: 0, p2: 0, p3: 0, p4: 0, walk: 0, x: 0, y: 0, alpha: 0 },
        fourTrace: { ...wideI, draw: 0, x: 0, y: 0 },
        pr1: { ...at(probeAt[0]), size: PROBE_PX },
        pr2: { ...at(probeAt[1]), size: PROBE_PX },
        pr3: { ...at(probeAt[2]), size: PROBE_PX },
        pr4: { ...at(probeAt[LAST_PROBE]), size: PROBE_PX },
        lp1: { text: "1" },
        lp2: { text: "2" },
        lp3: { text: "3" },
        lp4: { text: "4" },
        lblProbes: { ...at(lay.probes), text: L("Four places read") },
        fourSet: { alpha: 0 },
        ...keyE(),
        ...keyM(),
        ...keyR(0),
      },
      cues: [
        appear("fourClose", FOUR_PROBE_AT[0]),
        appear("fourSet", FOUR_PROBE_AT[0]),
        grow("fourClose", "p1", 1, FOUR_PROBE_AT[0]),
        grow("fourClose", "p2", 1, FOUR_PROBE_AT[1]),
        grow("fourClose", "p3", 1, FOUR_PROBE_AT[2]),
        grow("fourClose", "p4", 1, FOUR_PROBE_AT[LAST_PROBE]),
        grow("fourClose", "walk", 1, FOUR_WALK_AT),
        grow("fourTrace", "draw", 1, FOUR_TRACE_AT, SPIRAL_OVER),
        appear("keyR", FOUR_PROBE_AT[0]),
        appear("lblKeyR", FOUR_PROBE_AT[0]),
      ],
    },
    entering({
      id: "halve",
      pose: { ...rowName, ...tablePose(lay, 0) },
      acts: ["halve"],
    }),
    entering(
      {
        id: "order",
        pose: { ...rowName, ...orderColumns },
      },
      ["hdrO", "hdrK", "k0", "k1", "k2", "o0", "o1", "o2"],
    ),
    entering({
      id: "cost",
      pose: {
        base: { x0: b.x0, y0: b.baseY, x1: b.x1, y1: b.baseY },
        barE: { x: b.ex, base: b.baseY, width: b.barW, height: FULL },
        nmE: { x: b.ex, y: b.nameY, text: L("Euler") },
        nmR: { x: b.rx, y: b.nameY, text: L("Runge-Kutta") },
        title: { ...at(b.title), text: L("Directions in one turn") },
        nE: { x: b.ex, y: b.baseY + FULL + NUM_LIFT },
        nR: { x: b.rx, y: b.baseY + NUM_LIFT },
        partE: { x: b.ex, y: b.partY[0] },
        partR: { x: b.rx, y: b.partY[1] },
        ...costPose(lay, AIM_START),
        most: { alpha: 0, value: EULER_TOTAL },
      },
      acts: ["aim"],
    }),
    entering({
      id: "tiny",
      pose: {
        bandE: { x0: bands.x0, y0: bands.ey, x1: bands.x0 + bands.full, y1: bands.ey },
        bandR: { x0: bands.x0, y0: bands.ry, x1: bands.x0 + lenR, y1: bands.ry },
        tE: { x: bands.x0 + bands.full + bands.gap, y: bands.ey, value: EULER_TOTAL },
        tR: { x: bands.x0 + lenR + bands.gap, y: bands.ry, value: RK_TOTAL },
        tmE: { x: bands.x0, y: bands.ey + bands.nameDy, text: L("Euler") },
        tmR: { x: bands.x0, y: bands.ry + bands.nameDy, text: L("Runge-Kutta") },
        title: { ...at(b.title), text: L("Directions in one turn") },
        aimNo: { ...at(b.aim), value: AIMS[AIM_START] },
        ratio: { ...at(bands.ratio), value: RATIO },
      },
    }),
    entering({
      id: "next",
      pose: {
        loopD: { ...tilted, x: 0, y: 0 },
        spiralD: { ...tilted, draw: 1, x: 0, y: 0 },
        midTraceD: { ...tilted, draw: 1, x: 0, y: 0 },
        fourTraceD: { ...tilted, draw: 1, x: 0, y: 0 },
        zAxis: { x0: g.zBase[0], y0: g.zBase[1], x1: g.zBase[0], y1: g.zBase[1] + lay.zLen, draw: 0 },
        zHead: { x: g.zBase[0], y: g.zBase[1] + lay.zLen, draw: 0 },
        lblZ: { text: L("Third quantity"), alpha: 0 },
        answer: { ...at(lay.answer), text: L("Halved: error ÷{{a}}, ÷{{b}}, ÷{{c}}", { a: factorShown(0), b: factorShown(1), c: factorShown(2) }), alpha: 0 },
        ...keyE(),
        ...keyM(),
        ...keyR(),
      },
      cues: [
        ...cameraTo(["loopD", "spiralD", "midTraceD", "fourTraceD"], flat, 0, tilted),
        ...cameraTo(["loopD", "spiralD", "midTraceD", "fourTraceD"], tilted, TILT_AT, flat),
        grow("zAxis", "draw", 1, TILT_AT + TILT_OVER, GROW_OVER),
        grow("zHead", "draw", 1, TILT_AT + TILT_OVER + GROW_OVER, SHOW_OVER),
        appear("answer", ANSWER_AT),
        appear("lblZ", TILT_AT + TILT_OVER + GROW_OVER),
      ],
    }),
  ];
}

/** how many times smaller the error of a method gets when the piece is halved, as the answer line says */
function factorShown(row: number) {
  return Math.round(factorOf(METHODS[row], 0));
}

type Swinger = "orbit" | "swung";
const SWINGS: Record<Swinger, (turn: number) => Point> = { orbit: orbitAt, swung: spiralAt };
/** the camera of an item of the plane, from its held values */
const cameraOf = (read: Read<Is>, name: CamItem): Camera => ({ cx: read.value(name, "cx"), cy: read.value(name, "cy"), zoom: read.value(name, "zoom"), ox: read.value(name, "ox"), oy: read.value(name, "oy"), tilt: read.value(name, "tilt") });
/** where the point of the state is drawn on the stage, from the held values of the swing item */
const dotOn = (read: Read<Is>, name: Swinger): Point => toStage(cameraOf(read, name), SWINGS[name](read.value(name, "turn")));
/** where the end of a pull arrow is drawn, so its dot and name go with the plane when the camera moves */
const tipOn = (read: Read<Is>, which: number): Point => toStage(cameraOf(read, "pulls"), PULLS[which].tip);

const WIDE_STEPS = stepsOf(WIDE_LAY);
const NARROW_STEPS = stepsOf(NARROW_LAY);

export const scene = defineScene({
  items,
  narrow: { w: 100, h: 100 },
  wide: { w: 130, h: 75 },
  steps: WIDE_STEPS.map((step, i) => ({ ...step, narrow: NARROW_STEPS[i].pose, narrowCues: NARROW_STEPS[i].cues })),
  acts: {
    piece: {
      start: 0,
      pose: (v: number) => ({ euler1: { len: lerp(SHORT, 1, v), next: v } }),
    },
    halve: { start: 0, pose: (v: number) => tablePose(WIDE_LAY, v), narrow: (v: number) => tablePose(NARROW_LAY, v) },
    aim: { start: AIM_START, pose: (index: number) => costPose(WIDE_LAY, index), narrow: (index: number) => costPose(NARROW_LAY, index) },
  },
  links: [
    { item: "orbit", prop: "x", of: (read) => dotOn(read, "orbit")[0] },
    { item: "orbit", prop: "y", of: (read) => dotOn(read, "orbit")[1] },
    { item: "swung", prop: "x", of: (read) => dotOn(read, "swung")[0] },
    { item: "swung", prop: "y", of: (read) => dotOn(read, "swung")[1] },
    { item: "pullA", prop: "x", of: (read) => tipOn(read, 0)[0] },
    { item: "pullA", prop: "y", of: (read) => tipOn(read, 0)[1] },
    { item: "pullB", prop: "x", of: (read) => tipOn(read, 1)[0] },
    { item: "pullB", prop: "y", of: (read) => tipOn(read, 1)[1] },
    { item: "coilO", prop: "pos", of: (read) => orbitAt(read.value("orbit", "turn"))[0] },
    { item: "coilS", prop: "pos", of: (read) => spiralAt(read.value("swung", "turn"))[0] },
    { item: "nE", prop: "value", of: (read) => (read.value("most", "value") * read.value("barE", "height")) / FULL },
    { item: "nR", prop: "value", of: (read) => (read.value("most", "value") * read.value("barR", "height")) / FULL },
    { item: "nE", prop: "y", of: (read) => read.value("barE", "base") + read.value("barE", "height") + NUM_LIFT },
    { item: "nR", prop: "y", of: (read) => read.value("barR", "base") + read.value("barR", "height") + NUM_LIFT },
    { item: "partE", prop: "value", of: (read) => read.value("nE", "value") / EULER_READS },
    { item: "partR", prop: "value", of: (read) => read.value("nR", "value") / RK_READS },
  ],
});
