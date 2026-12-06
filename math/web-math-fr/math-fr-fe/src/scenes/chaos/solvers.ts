import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num } from "@/lib/storyline";
import { lerp, sBox, sDot, sFrame, sLine, sRing } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { lerpPoint, partOf } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, labelOf, numberOf, pathOf, segmentOf } from "@/scenes/stage/items";
import { half } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import type { Ctx, Cue, CustomItem, Item, Pose, Read, Step } from "@/scenes/stage/types";
import { oscillator } from "@/systems/flow";
import { AIMS, COARSE, FIRST, METHODS, TURN, factorOf, orderOf, rowOf, totalReads } from "@/systems/solvers";

// the errors of the three methods are told apart by the colours of the three paths
export { slopeOf } from "@/systems/solvers";

// the weight on its spring, at the left of the stage: its wall, its rest place, how far the state moves it, its size
const WALL_X = 3;
const WALL_H = 6;
const SPRING_Y = 48;
const REST_X = 17;
const SWING_K = 4;
const WEIGHT_W = 6;
const WEIGHT_H = 5;
const COILS = 5;
const COIL_H = 1.6;
const LEAD = 1.2;
const FLOOR_X = 33;
const SWING_NO_X = 18;
const SWING_NO_Y = 38;

// the plane of position and speed, in the middle and at the right
const PANEL: Box = { x0: 36, y0: 2, x1: 98, y1: 73 };
const WIDE_PAD = 5;
const OPEN_ZOOM = 14;
const OPEN_OX = 56;
const OPEN_OY = 38;
const AXIS_REACH = 1.4;
const ZOOM_TALL = 32;
const ZOOM_OX = 62;
const ZOOM_OY = 38;
const TILT_ANGLE = 1.2;
const Z_LEN = 20;
// the arrow head of the third axis, and where the answer line stands
const Z_HEAD_LEN = 2.5;
const Z_HEAD_WIDE = 1.5;
const ANSWER_X = 40;
const ANSWER_Y = 72;
const CIRCLE_N = 120;
const LOOP_W = 1.5;
const PATH_W = 2;
// the midpoint path is drawn thicker, so it shows as a border where the Runge-Kutta path lies on it
const WIDE_PATH_W = 5;
// the margin of the frame of the plane, in units of the state, and the tilt it shows
const FRAME_PAD = 0.4;
const PIECE_W = 2.5;
const THIN = 1;
const RING_R = 1.2;
const DOT_PX = 5;
const PROBE_PX = 4;
const HEAD = 1.6;
const HEAD_ANGLE = 0.5;
const DASH = [4, 3];
// how long a direction piece is, in pieces: the short one first drawn, and the one that stands at the end of a piece
const SHORT = 0.3;
const ARROW_PIECES = 0.35;
const EULER_DIM = 0.35;
// an opacity under the engine's hidden limit that is not 0, so a cue that brings an item back to 0 is a change
const UNSEEN = 0.005;
const PRE_NUDGE = 0.01;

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
const OUT_GAP_AT = LEAVE_WAIT + CAM_OVER + 0.1;
const OUT_LEAVE_AT = OUT_GAP_AT + 1.6;
const OUT_SPIRAL_AT = OUT_LEAVE_AT + BACK_AFTER;
const SPIRAL_OVER = 1.2;
const ZOOM_READY = LEAVE_WAIT + CAM_OVER + 0.1;
const MID_GHOST_AT = ZOOM_READY;
const MID_READ_AT = MID_GHOST_AT + 0.6;
const MID_WALK_AT = MID_READ_AT + 0.6;
const MID_LEAVE_AT = MID_WALK_AT + 0.8;
const FOUR_PROBE_AT = [ZOOM_READY, ZOOM_READY + 0.4, ZOOM_READY + 0.8, ZOOM_READY + 1.2];
const FOUR_WALK_AT = ZOOM_READY + 1.6;
const FOUR_LEAVE_AT = FOUR_WALK_AT + 0.8;
const TILT_AT = 0.8;
const TILT_OVER = 1.2;
const ANSWER_AT = TILT_AT + TILT_OVER;

// the table and the bars
const NAME_X = 2;
const COL_A = 40;
const COL_B = 54;
const COL_C = 67;
const COL_D = 79;
const COL_E = 91;
// the headers of the second row: over the two error columns, and over the factors
const HEAD_ERR_X = 47;
const HEAD_FACTOR_X = 71;
const HEAD_ORDER_X = 99;
// the order step keeps the factors where they are and puts the calculation and the order to their right
const COL_K = 73;
const COL_O = 95;
const HEAD_Y = 62;
const UNIT_Y = 71;
const ROW_Y = [50, 40, 30];
// the pieces a turn of the table's three columns: the first, the first halved, the first halved again
const THIRD = FIRST * 4;
const ERR_DIGITS = 0;
const FACTOR_DIGITS = 1;
const BASE_Y = 14;
const FULL = 38;
const BAR_W = 16;
const BAR_E_X = 40;
const BAR_R_X = 76;
const NUM_LIFT = 3.5;
const NAME_DROP = 5;
const TITLE_Y = 69;
const AIM_Y = 63;
const BASE_X0 = 10;
const BASE_X1 = 90;

// the colour samples
// the note that explains the numbered points of the Runge-Kutta close view, in the empty left of the stage
const PROBES_X = 2;
const PROBES_Y = 40;
const KEY_X0 = 2;
const KEY_X1 = 7;
const KEY_LABEL_X = 8.5;
const KEY_Y = [22, 13, 4];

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

// the camera: the state (cx, cy) stands at the stage point (ox, oy), zoom stage units to one unit of state, and the plane tilted back by tilt
type View = { cx: number; cy: number; zoom: number; ox: number; oy: number; tilt: number };
const VIEW_PROPS = ["cx", "cy", "zoom", "ox", "oy", "tilt"] as const;
type ViewProp = (typeof VIEW_PROPS)[number];
const toStage = (v: View, p: Point): Point => [v.ox + (p[0] - v.cx) * v.zoom, v.oy + (p[1] - v.cy) * v.zoom * Math.cos(v.tilt)];

/** a view that holds the points inside a box, centred */
function fitView(box: Box, pts: Point[], pad: number): View {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const zoom = Math.min((box.x1 - box.x0 - 2 * pad) / (x1 - x0), (box.y1 - box.y0 - 2 * pad) / (y1 - y0));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, zoom, ox: (box.x0 + box.x1) / 2, oy: (box.y0 + box.y1) / 2, tilt: 0 };
}

const OPEN: View = { cx: 0, cy: 0, zoom: OPEN_ZOOM, ox: OPEN_OX, oy: OPEN_OY, tilt: 0 };
const WIDE: View = fitView(PANEL, [...SPIRAL, ...CIRCLE], WIDE_PAD);
const ZOOM: View = { cx: (1 + Math.cos(H)) / 2, cy: -H / 2, zoom: ZOOM_TALL / H, ox: ZOOM_OX, oy: ZOOM_OY, tilt: 0 };
const TILTED: View = { ...WIDE, tilt: TILT_ANGLE };
// the wide view as a step waits to zoom in: a hair off the real one, so the cue back to the real one is a change
const WIDE_PRE: View = { cx: WIDE.cx + PRE_NUDGE, cy: WIDE.cy + PRE_NUDGE, zoom: WIDE.zoom + PRE_NUDGE, ox: WIDE.ox + PRE_NUDGE, oy: WIDE.oy + PRE_NUDGE, tilt: WIDE.tilt };
const Z_TIP: Point = [WIDE.ox, WIDE.oy + Z_LEN];
const Z_HEAD: Point[] = [[Z_TIP[0] - Z_HEAD_WIDE, Z_TIP[1] - Z_HEAD_LEN], Z_TIP, [Z_TIP[0] + Z_HEAD_WIDE, Z_TIP[1] - Z_HEAD_LEN]];
/** how many times smaller the error of a method gets when the piece is halved, as the answer line says */
const factorShown = (row: number) => Math.round(factorOf(METHODS[row], 0));

const insidePanel = (p: Point) => p[0] >= PANEL.x0 && p[0] <= PANEL.x1 && p[1] >= PANEL.y0 && p[1] <= PANEL.y1;

/** what a label keeps clear of on a line of the plane: its runs inside the panel, since a zoomed line runs far outside the stage */
function markRuns(pts: Point[], r: number): Mark[] {
  const out: Mark[] = [];
  let run: Point[] = [];
  for (const p of pts) {
    if (insidePanel(p)) run.push(p);
    else {
      if (run.length) out.push({ pts: run, r });
      run = [];
    }
  }
  if (run.length) out.push({ pts: run, r });
  return out;
}

/** draw inside the panel, so a zoomed line is cut at its edge and never crosses the weight or the texts */
function clipped(ctx: Ctx, draw: () => void) {
  const { pen, st } = ctx;
  pen.ctx.save();
  pen.ctx.beginPath();
  pen.ctx.rect(st.px(PANEL.x0), st.py(PANEL.y1), st.px(PANEL.x1) - st.px(PANEL.x0), st.py(PANEL.y0) - st.py(PANEL.y1));
  pen.ctx.clip();
  draw();
  pen.ctx.restore();
}

const lineOf = (ctx: Ctx, pts: Point[], colour: string, weight: number) => {
  if (pts.length > 1) sLine(ctx.pen, ctx.st, pts, colour, weight);
};
const dashed = (ctx: Ctx, draw: () => void) => {
  ctx.pen.ctx.setLineDash(DASH);
  draw();
  ctx.pen.ctx.setLineDash([]);
};

/** the shaft and the two strokes of the head of an arrow, on the stage, from a state point along a direction for some pieces */
function arrowOf(v: View, from: Point, dir: Point, pieces: number): Point[][] {
  const a = toStage(v, from);
  const b = toStage(v, along(from, dir, pieces * H));
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const heads = [-1, 1].map((side): Point[] => {
    const t = angle + Math.PI + side * HEAD_ANGLE;
    return [b, [b[0] + Math.cos(t) * HEAD, b[1] + Math.sin(t) * HEAD]];
  });
  return pieces > 0 ? [[a, b], ...heads] : [];
}

const EXTENT = [...SPIRAL, ...CIRCLE];
const [FX0, FX1] = [Math.min(...EXTENT.map((q) => q[0])) - FRAME_PAD, Math.max(...EXTENT.map((q) => q[0])) + FRAME_PAD];
const [FY0, FY1] = [Math.min(...EXTENT.map((q) => q[1])) - FRAME_PAD, Math.max(...EXTENT.map((q) => q[1])) + FRAME_PAD];
/** the outline of the plane of the state, which shows its tilt */
const FRAME: Point[] = [[FX0, FY0], [FX1, FY0], [FX1, FY1], [FX0, FY1], [FX0, FY0]];

type PlaneProp = ViewProp | "x" | "y";
type Placed = Record<PlaneProp, number>;

const loop: CustomItem<PlaneProp> = {
  kind: "custom",
  props: [...VIEW_PROPS, "x", "y"],
  draw: (ctx, p: Placed) => {
    const start = toStage(p, P0);
    clipped(ctx, () => {
      if (p.tilt > 0) lineOf(ctx, FRAME.map((q) => toStage(p, q)), MUTED, THIN);
      lineOf(ctx, CIRCLE.map((q) => toStage(p, q)), MUTED, LOOP_W);
      sRing(ctx.pen, ctx.st, start[0], start[1], RING_R, INK, THIN);
    });
  },
  marks: (ctx, p: Placed) => [...markRuns(CIRCLE.map((q) => toStage(p, q)), half(ctx.st, LOOP_W)), ...markRuns([toStage(p, P0)], RING_R + half(ctx.st, THIN))],
};

/** a path drawn from its start by a share of its length */
function traceOf(pts: Point[], colour: () => string, weight = PATH_W): CustomItem<PlaneProp | "draw"> {
  const drawn = (p: Record<PlaneProp | "draw", number>): Point[] => (p.draw > 0 ? partOf(pts, p.draw).map((q) => toStage(p, q)) : []);
  return {
    kind: "custom",
    props: [...VIEW_PROPS, "draw", "x", "y"],
    draw: (ctx, p) => clipped(ctx, () => lineOf(ctx, drawn(p), colour(), weight)),
    marks: (ctx, p) => markRuns(drawn(p), half(ctx.st, weight)),
  };
}

// the first piece of Euler's path: a short piece of direction that grows to the whole piece, and the direction at its end
const E1 = along(P0, slope(P0), H);
const euler1: CustomItem<PlaneProp | "len" | "next"> = {
  kind: "custom",
  props: [...VIEW_PROPS, "len", "next", "x", "y"],
  draw: (ctx, p) => {
    const [first, second] = pieceLines(p);
    clipped(ctx, () => {
      lineOf(ctx, first, TWO, PIECE_W);
      lineOf(ctx, second, TWO, PATH_W);
    });
  },
  marks: (ctx, p) => pieceLines(p).flatMap((pts) => markRuns(pts, half(ctx.st, PIECE_W))),
};
function pieceLines(p: Record<PlaneProp | "len" | "next", number>): [Point[], Point[]] {
  const first = [toStage(p, P0), toStage(p, along(P0, slope(P0), p.len * H))];
  const second = p.next > 0 ? [toStage(p, E1), toStage(p, along(E1, slope(E1), p.next * SHORT * H))] : [];
  return [first, second];
}

// the midpoint method looked at closely: half a piece ahead, the direction read there, then the whole piece
const MID_AT = along(P0, slope(P0), H / 2);
const MID_AHEAD = slope(MID_AT);
const MID_END = along(P0, MID_AHEAD, H);
type MidProp = PlaneProp | "ghost" | "read" | "walk";
const midLines = (p: Record<MidProp, number>) => ({
  ghost: p.ghost > 0 ? [toStage(p, P0), toStage(p, lerpPoint(P0, MID_AT, p.ghost))] : [],
  arrow: arrowOf(p, MID_AT, MID_AHEAD, ARROW_PIECES * p.read),
  walk: p.walk > 0 ? [toStage(p, P0), toStage(p, lerpPoint(P0, MID_END, p.walk))] : [],
});
const midClose: CustomItem<MidProp> = {
  kind: "custom",
  props: [...VIEW_PROPS, "ghost", "read", "walk", "x", "y"],
  draw: (ctx, p) => {
    const lines = midLines(p);
    clipped(ctx, () => {
      dashed(ctx, () => lineOf(ctx, lines.ghost, SKY, PIECE_W));
      for (const part of lines.arrow) lineOf(ctx, part, SKY, PATH_W);
      lineOf(ctx, lines.walk, SKY, PIECE_W);
    });
  },
  marks: (ctx, p) => {
    const lines = midLines(p);
    return [lines.ghost, lines.walk, ...lines.arrow].flatMap((pts) => markRuns(pts, half(ctx.st, PIECE_W)));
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
  walk: p.walk > 0 ? [toStage(p, P0), toStage(p, lerpPoint(P0, FOUR_END, p.walk))] : [],
});
const fourClose: CustomItem<FourProp> = {
  kind: "custom",
  props: [...VIEW_PROPS, "p1", "p2", "p3", "p4", "walk", "x", "y"],
  draw: (ctx, p) => {
    const lines = fourLines(p);
    clipped(ctx, () => {
      for (const part of lines.arrows) lineOf(ctx, part, ONE, PATH_W);
      lineOf(ctx, lines.walk, ONE, PIECE_W);
    });
  },
  marks: (ctx, p) => {
    const lines = fourLines(p);
    return [lines.walk, ...lines.arrows].flatMap((pts) => markRuns(pts, half(ctx.st, PIECE_W)));
  },
};

// the weight and the point of the state, which move together: one turn is a share of 1 of the way round
type SwingProp = PlaneProp | "turn";
const weightLeft = (x: number) => REST_X + SWING_K * x - WEIGHT_W / 2;

function drawSpring(ctx: Ctx, x: number) {
  const { pen, st } = ctx;
  const left = weightLeft(x);
  sLine(pen, st, [[WALL_X, SPRING_Y - WALL_H], [WALL_X, SPRING_Y + WALL_H]], MUTED, LOOP_W);
  sLine(pen, st, [[WALL_X, SPRING_Y - WEIGHT_H / 2], [FLOOR_X, SPRING_Y - WEIGHT_H / 2]], MUTED, THIN);
  const coil: Point[] = [[WALL_X, SPRING_Y]];
  const [from, to] = [WALL_X + LEAD, left - LEAD];
  for (let i = 1; i < COILS * 2; i += 1) coil.push([lerp(from, to, i / (COILS * 2)), SPRING_Y + (i % 2 === 1 ? COIL_H : -COIL_H)]);
  coil.push([to, SPRING_Y], [left, SPRING_Y]);
  sLine(pen, st, coil, INK, THIN);
  sBox(pen, st, left, SPRING_Y - WEIGHT_H / 2, left + WEIGHT_W, SPRING_Y + WEIGHT_H / 2, GROUND);
  sFrame(pen, st, left, SPRING_Y - WEIGHT_H / 2, left + WEIGHT_W, SPRING_Y + WEIGHT_H / 2, INK, LOOP_W);
}

function swingOf(at: (turn: number) => Point): CustomItem<SwingProp> {
  return {
    kind: "custom",
    props: [...VIEW_PROPS, "turn", "x", "y"],
    draw: (ctx, p) => {
      const q = at(p.turn);
      const dot = toStage(p, q);
      drawSpring(ctx, q[0]);
      clipped(ctx, () => sDot(ctx.pen, ctx.st, dot[0], dot[1], DOT_PX, INK));
    },
    marks: (ctx, p) => [
      { box: { x0: WALL_X, y0: SPRING_Y - WALL_H, x1: FLOOR_X, y1: SPRING_Y + WALL_H } },
      { pts: [toStage(p, at(p.turn))], r: DOT_PX / ctx.st.unit },
    ],
  };
}
const orbitAt = (turn: number): Point => circleAt(TURN * turn);
const spiralAt = (turn: number): Point => onTrail(SPIRAL, turn * COARSE);

const rowsOf = <P extends string, I extends Item>(prefix: P, make: (row: Row) => I) =>
  Object.fromEntries(ROWS.map((r) => [`${prefix}${r}`, make(r)])) as Record<`${P}${Row}`, I>;
const rowPose = <P extends string, V>(prefix: P, make: (row: Row) => V) => Object.fromEntries(ROWS.map((r) => [`${prefix}${r}`, make(r)])) as Partial<Record<`${P}${Row}`, V>>;

const errorText = (v: number) => v.toExponential(ERR_DIGITS);
const factorText = (v: number) => `÷${v.toFixed(0)}`;
const countText = (v: number) => num(v);
const orderText = (v: number) => String(Math.round(v));

const probeSides = [["right", "right above", "right below", "above", "below"], ["right", "right above", "right below", "above", "below"], ["left", "left above", "left below", "above", "below"], ["left", "left above", "left below", "above", "below"]] as const;

const items = {
  // the plane
  loop,
  spiral: traceOf(SPIRAL, () => TWO),
  midTrace: traceOf(MIDWAY, () => SKY, WIDE_PATH_W),
  fourTrace: traceOf(FOURWAY, () => ONE),
  euler1,
  midClose,
  fourClose,
  orbit: swingOf(orbitAt),
  swung: swingOf(spiralAt),
  axX: segmentOf(() => MUTED, THIN),
  axY: segmentOf(() => MUTED, THIN),
  lblPos: labelOf(() => MUTED, "center", { of: "axX", sides: ["left", "left above", "left below"] }),
  lblSpeed: labelOf(() => MUTED, "center", { of: "axY", sides: ["above"] }),
  lblState: labelOf(() => INK, "center", { of: "orbit" }),
  lblDir: labelOf(() => INK, "center", { of: "euler1", sides: ["right below", "right", "below"] }),
  // the close views
  gap: segmentOf(() => INK, PIECE_W),
  lblGap: labelOf(() => INK, "center", { of: "gap", sides: ["left", "above", "below"] }),
  gapSet: { kind: "group", members: ["gap", "lblGap"] } as Item,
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
  // the swing of the weight
  swingNo: numberOf(() => INK, "center", (v: number) => v.toFixed(FACTOR_DIGITS)),
  lblSwing: labelOf(() => MUTED, "center", { of: "swingNo", sides: ["right", "below"] }),
  // the table
  hdrUnit: labelOf(() => MUTED, "left"),
  hdrA: labelOf(() => MUTED, "center"),
  hdrB: labelOf(() => MUTED, "center"),
  hdrD: labelOf(() => MUTED, "center"),
  hdrO: labelOf(() => MUTED, "right"),
  hdrK: labelOf(() => MUTED, "left"),
  hdrErr: labelOf(() => MUTED, "center"),
  hdrC: labelOf(() => MUTED, "center"),
  ...rowsOf("nm", (r) => labelOf(COLOUR[r], "left")),
  ...rowsOf("a", () => numberOf(() => INK, "center", errorText)),
  ...rowsOf("b", () => numberOf(() => INK, "center", errorText)),
  ...rowsOf("c", () => numberOf(() => INK, "center", errorText)),
  ...rowsOf("f", () => numberOf(() => INK, "center", factorText)),
  ...rowsOf("g", () => numberOf(() => INK, "center", factorText)),
  ...rowsOf("k", () => labelOf(() => INK, "left")),
  ...rowsOf("o", () => numberOf(() => INK, "center", orderText)),
  // the bars of the cost
  base: segmentOf(() => MUTED, THIN),
  barE: barOf(() => TWO),
  barR: barOf(() => ONE),
  most: numberOf(() => INK, "center", countText),
  nE: numberOf(() => INK, "center", countText),
  nR: numberOf(() => INK, "center", countText),
  nmE: labelOf(() => INK, "center"),
  nmR: labelOf(() => INK, "center"),
  title: labelOf(() => MUTED, "left"),
  aimNo: numberOf(() => INK, "left", (v: number) => L("Error at most {{e}}", { e: String(v) })),
  // the third axis
  zAxis: segmentOf(() => MUTED, PATH_W),
  zHead: pathOf(() => MUTED, Z_HEAD, PATH_W),
  answer: labelOf(() => INK, "left"),
  lblZ: labelOf(() => MUTED, "center", { of: "zAxis", sides: ["above", "right"] }),
};
type Is = typeof items;
type CamItem = "loop" | "spiral" | "midTrace" | "fourTrace" | "euler1" | "midClose" | "fourClose" | "orbit" | "swung";

/** the cues that bring these items of the plane from a view to another over the time the camera takes; a value the two views share is left alone */
const cameraTo = (names: CamItem[], v: View, at: number, from: View): Cue<Is>[] =>
  names.flatMap((item) => VIEW_PROPS.filter((prop) => v[prop] !== from[prop]).map((prop) => ({ at, item, prop, to: v[prop], over: CAM_OVER }) as Cue<Is>));
const appear = (item: keyof Is & string, at: number): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over: SHOW_OVER }) as Cue<Is>;
const vanish = (item: keyof Is & string, at: number): Cue<Is> => ({ at, item, prop: "alpha", to: 0, over: SHOW_OVER }) as Cue<Is>;
const grow = (item: keyof Is & string, prop: string, to: number, at: number, over = GROW_OVER): Cue<Is> => ({ at, item, prop, to, over }) as Cue<Is>;

// where each thing stands on the stage in the close views and the open view
const shortTip = toStage(OPEN, along(P0, slope(P0), SHORT * H));
// the label of the direction piece stands at the tip of its short form, in every step, so its place never has to move
const TIP = { x: shortTip[0], y: shortTip[1] };
const gapFrom = toStage(ZOOM, E1);
const gapTo = toStage(ZOOM, circleAt(H));
const midHalf = toStage(ZOOM, MID_AT);
const probeAt = PROBES.map(([at]) => toStage(ZOOM, at));

const axesPose = {
  axX: { x0: OPEN_OX + AXIS_REACH * OPEN_ZOOM, y0: OPEN_OY, x1: OPEN_OX - AXIS_REACH * OPEN_ZOOM, y1: OPEN_OY },
  axY: { x0: OPEN_OX, y0: OPEN_OY - AXIS_REACH * OPEN_ZOOM, x1: OPEN_OX, y1: OPEN_OY + AXIS_REACH * OPEN_ZOOM },
  lblPos: { text: L("Position") },
  lblSpeed: { text: L("Speed") },
};
/** the colour sample of a row of the key: a short line and the name of the method beside it */
const keyOf = (row: Row, alpha?: number) => ({
  seg: { x0: KEY_X0, y0: KEY_Y[row], x1: KEY_X1, y1: KEY_Y[row], ...(alpha === undefined ? {} : { alpha }) },
  lbl: { x: KEY_LABEL_X, y: KEY_Y[row], text: NAMES[row](), ...(alpha === undefined ? {} : { alpha }) },
});
const keyE = (alpha?: number) => ({ keyE: keyOf(0, alpha).seg, lblKeyE: keyOf(0, alpha).lbl });
const keyM = (alpha?: number) => ({ keyM: keyOf(1, alpha).seg, lblKeyM: keyOf(1, alpha).lbl });
const keyR = (alpha?: number) => ({ keyR: keyOf(2, alpha).seg, lblKeyR: keyOf(2, alpha).lbl });

// the table, step by step: names and the columns each step shows
const rowName = rowPose("nm", (r) => ({ x: NAME_X, y: ROW_Y[r], text: NAMES[r]() }));
const factorHead = { hdrC: { x: HEAD_FACTOR_X, y: UNIT_Y, text: L("Smaller by") } };
const headRow = {
  hdrUnit: { x: NAME_X, y: HEAD_Y, text: L("Pieces a turn") },
  hdrA: { x: COL_A, y: HEAD_Y, text: String(FIRST) },
  hdrB: { x: COL_B, y: HEAD_Y, text: String(FIRST * 2) },
  hdrErr: { x: HEAD_ERR_X, y: UNIT_Y, text: L("Error") },
  ...factorHead,
};
const factors = (x: number) => rowPose("f", (r) => ({ x, y: ROW_Y[r], value: factorOf(METHODS[r], 0) }));
const errorsAB = {
  ...rowPose("a", (r) => ({ x: COL_A, y: ROW_Y[r], value: rowOf(METHODS[r], FIRST).error })),
  ...rowPose("b", (r) => ({ x: COL_B, y: ROW_Y[r], value: rowOf(METHODS[r], FIRST * 2).error })),
  ...factors(COL_C),
};
const moreColumns = (alpha: number) => ({
  hdrD: { x: COL_D, y: HEAD_Y, text: String(THIRD), alpha },
  ...rowPose("c", (r) => ({ x: COL_D, y: ROW_Y[r], value: rowOf(METHODS[r], THIRD).error, alpha })),
  ...rowPose("g", (r) => ({ x: COL_E, y: ROW_Y[r], value: factorOf(METHODS[r], 1), alpha })),
});
const orderColumns = {
  hdrO: { x: HEAD_ORDER_X, y: UNIT_Y, text: L("Order") },
  hdrK: { x: COL_K, y: HEAD_Y, text: L("Calculation") },
  ...factorHead,
  ...factors(COL_C),
  ...rowPose("k", (r) => ({ x: COL_K, y: ROW_Y[r], text: CALC[r] })),
  ...rowPose("o", (r) => ({ x: COL_O, y: ROW_Y[r], value: Math.round(orderOf(METHODS[r])) })),
};

// the bars of the cost: their heights follow the accuracy asked for, and the counts are read back from the heights
const costPose = (index: number) => {
  const aim = AIMS[Math.round(index)];
  const [euler, rk] = [totalReads("euler", aim), totalReads("rk4", aim)];
  return {
    most: { value: euler },
    barR: { x: BAR_R_X, base: BASE_Y, width: BAR_W, height: (FULL * rk) / euler },
    aimNo: { x: KEY_X0, y: AIM_Y, value: aim },
  };
};
const AIM_START = 2;

type Swinger = "orbit" | "swung";
const SWINGS: Record<Swinger, (turn: number) => Point> = { orbit: orbitAt, swung: spiralAt };
/** where the point of the state is drawn on the stage, from the held values of the swing item */
const dotOn = (read: Read<Is>, name: Swinger): Point => {
  const v: View = { cx: read.value(name, "cx"), cy: read.value(name, "cy"), zoom: read.value(name, "zoom"), ox: read.value(name, "ox"), oy: read.value(name, "oy"), tilt: read.value(name, "tilt") };
  return toStage(v, SWINGS[name](read.value(name, "turn")));
};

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

export const scene = defineScene({
  items,
  steps: [
    entering(
      {
        id: "spring",
        pose: {
          loop: { ...OPEN, x: 0, y: 0 },
          ...axesPose,
          orbit: { ...OPEN, turn: 0 },
          lblState: { text: L("State") },
        },
        cues: [grow("orbit", "turn", 2, BEGIN, PERIOD * 2)],
      },
      ["orbit", "lblState"],
    ),
    entering(
      {
        id: "euler",
        pose: {
          loop: { ...OPEN, x: 0, y: 0 },
          ...axesPose,
          euler1: { ...OPEN, len: SHORT, next: 0, ...TIP },
          lblDir: { text: L("Direction") },
        },
        acts: ["piece"],
      },
      ["euler1", "lblDir"],
    ),
    {
      id: "outward",
      pose: {
        loop: { ...OPEN, x: 0, y: 0 },
        euler1: { ...OPEN, len: 1, next: 0, ...TIP },
        spiral: { ...OPEN, draw: 0, x: 0, y: 0 },
        gap: { x0: gapFrom[0], y0: gapFrom[1], x1: gapTo[0], y1: gapTo[1] },
        lblGap: { text: L("Error") },
        gapSet: { alpha: UNSEEN },
        ...keyE(0),
      },
      cues: [
        ...cameraTo(["loop", "euler1", "spiral"], ZOOM, LEAVE_WAIT, OPEN),
        appear("gapSet", OUT_GAP_AT),
        vanish("gapSet", OUT_LEAVE_AT),
        ...cameraTo(["loop", "euler1", "spiral"], WIDE, OUT_LEAVE_AT + LEAVE_WAIT, ZOOM),
        grow("spiral", "draw", 1, OUT_SPIRAL_AT, SPIRAL_OVER),
        appear("keyE", OUT_GAP_AT),
        appear("lblKeyE", OUT_GAP_AT),
      ],
    },
    entering(
      {
        id: "energy",
        pose: {
          loop: { ...WIDE, x: 0, y: 0 },
          spiral: { ...WIDE, draw: 1, x: 0, y: 0 },
          swung: { ...WIDE, turn: 0 },
          swingNo: { x: SWING_NO_X, y: SWING_NO_Y, value: 1 },
          lblSwing: { text: L("Swing") },
          ...keyE(),
        },
        cues: [grow("swung", "turn", 1, BEGIN, PERIOD), grow("swingNo", "value", SWING_END, BEGIN + PERIOD, SHOW_OVER)],
      },
      ["swung", "swingNo", "lblSwing"],
    ),
    {
      id: "midpoint",
      pose: {
        loop: { ...WIDE_PRE, x: 0, y: 0 },
        spiral: { ...WIDE_PRE, draw: 1, x: 0, y: 0 },
        euler1: { ...WIDE_PRE, len: 1, next: 0, ...TIP, alpha: EULER_DIM },
        midClose: { ...WIDE_PRE, ghost: 0, read: 0, walk: 0, x: 0, y: 0, alpha: UNSEEN },
        midTrace: { ...WIDE_PRE, draw: 0, x: 0, y: 0 },
        halfDot: { x: midHalf[0], y: midHalf[1], size: PROBE_PX },
        lblHalf: { text: L("Half a piece") },
        midSet: { alpha: UNSEEN },
        ...keyE(),
        ...keyM(0),
      },
      cues: [
        ...cameraTo(["loop", "spiral", "euler1", "midClose", "midTrace"], ZOOM, LEAVE_WAIT, WIDE),
        appear("midClose", MID_GHOST_AT),
        appear("midSet", MID_GHOST_AT),
        grow("midClose", "ghost", 1, MID_GHOST_AT),
        grow("midClose", "read", 1, MID_READ_AT),
        grow("midClose", "walk", 1, MID_WALK_AT),
        vanish("midClose", MID_LEAVE_AT),
        vanish("midSet", MID_LEAVE_AT),
        ...cameraTo(["loop", "spiral", "euler1", "midClose", "midTrace"], WIDE, MID_LEAVE_AT + LEAVE_WAIT, ZOOM),
        grow("midTrace", "draw", 1, MID_LEAVE_AT + BACK_AFTER, SPIRAL_OVER),
        appear("keyM", MID_GHOST_AT),
        appear("lblKeyM", MID_GHOST_AT),
      ],
    },
    {
      id: "four",
      pose: {
        loop: { ...WIDE_PRE, x: 0, y: 0 },
        spiral: { ...WIDE_PRE, draw: 1, x: 0, y: 0 },
        midTrace: { ...WIDE_PRE, draw: 1, x: 0, y: 0 },
        euler1: { ...WIDE_PRE, len: 1, next: 0, ...TIP, alpha: EULER_DIM },
        fourClose: { ...WIDE_PRE, p1: 0, p2: 0, p3: 0, p4: 0, walk: 0, x: 0, y: 0, alpha: UNSEEN },
        fourTrace: { ...WIDE_PRE, draw: 0, x: 0, y: 0 },
        pr1: { x: probeAt[0][0], y: probeAt[0][1], size: PROBE_PX, alpha: 0 },
        pr2: { x: probeAt[1][0], y: probeAt[1][1], size: PROBE_PX, alpha: 0 },
        pr3: { x: probeAt[2][0], y: probeAt[2][1], size: PROBE_PX, alpha: 0 },
        pr4: { x: probeAt[3][0], y: probeAt[3][1], size: PROBE_PX, alpha: 0 },
        lp1: { text: "1", alpha: 0 },
        lp2: { text: "2", alpha: 0 },
        lp3: { text: "3", alpha: 0 },
        lp4: { text: "4", alpha: 0 },
        lblProbes: { x: PROBES_X, y: PROBES_Y, text: L("Four places read") },
        fourSet: { alpha: UNSEEN },
        ...keyE(),
        ...keyM(),
        ...keyR(0),
      },
      cues: [
        ...cameraTo(["loop", "spiral", "euler1", "midTrace", "fourClose", "fourTrace"], ZOOM, LEAVE_WAIT, WIDE),
        appear("fourClose", FOUR_PROBE_AT[0]),
        appear("fourSet", FOUR_PROBE_AT[0]),
        appear("pr1", FOUR_PROBE_AT[0]),
        appear("lp1", FOUR_PROBE_AT[0]),
        appear("pr2", FOUR_PROBE_AT[1]),
        appear("lp2", FOUR_PROBE_AT[1]),
        appear("pr3", FOUR_PROBE_AT[2]),
        appear("lp3", FOUR_PROBE_AT[2]),
        appear("pr4", FOUR_PROBE_AT[3]),
        appear("lp4", FOUR_PROBE_AT[3]),
        grow("fourClose", "p1", 1, FOUR_PROBE_AT[0]),
        grow("fourClose", "p2", 1, FOUR_PROBE_AT[1]),
        grow("fourClose", "p3", 1, FOUR_PROBE_AT[2]),
        grow("fourClose", "p4", 1, FOUR_PROBE_AT[3]),
        grow("fourClose", "walk", 1, FOUR_WALK_AT),
        vanish("fourClose", FOUR_LEAVE_AT),
        vanish("fourSet", FOUR_LEAVE_AT),
        ...cameraTo(["loop", "spiral", "euler1", "midTrace", "fourClose", "fourTrace"], WIDE, FOUR_LEAVE_AT + LEAVE_WAIT, ZOOM),
        grow("fourTrace", "draw", 1, FOUR_LEAVE_AT + BACK_AFTER, SPIRAL_OVER),
        appear("keyR", FOUR_PROBE_AT[0]),
        appear("lblKeyR", FOUR_PROBE_AT[0]),
      ],
    },
    entering({
      id: "halve",
      pose: {
        ...headRow,
        ...rowName,
        ...errorsAB,
        ...moreColumns(0),
      },
      acts: ["halve"],
    }),
    entering(
      {
        id: "order",
        pose: {
          ...rowName,
          ...orderColumns,
        },
      },
      ["hdrO", "hdrK", "k0", "k1", "k2", "o0", "o1", "o2"],
    ),
    entering({
      id: "cost",
      pose: {
        base: { x0: BASE_X0, y0: BASE_Y, x1: BASE_X1, y1: BASE_Y },
        barE: { x: BAR_E_X, base: BASE_Y, width: BAR_W, height: FULL },
        nmE: { x: BAR_E_X, y: BASE_Y - NAME_DROP, text: L("Euler") },
        nmR: { x: BAR_R_X, y: BASE_Y - NAME_DROP, text: L("Runge-Kutta") },
        title: { x: KEY_X0, y: TITLE_Y, text: L("Directions in one turn") },
        nE: { x: BAR_E_X, y: BASE_Y + FULL + NUM_LIFT },
        nR: { x: BAR_R_X, y: BASE_Y + NUM_LIFT },
        ...costPose(AIM_START),
        most: { alpha: 0, value: totalReads("euler", AIMS[AIM_START]) },
      },
      acts: ["aim"],
    }),
    entering({
      id: "next",
      pose: {
        loop: { ...TILTED, x: 0, y: 0 },
        spiral: { ...TILTED, draw: 1, x: 0, y: 0 },
        midTrace: { ...TILTED, draw: 1, x: 0, y: 0 },
        fourTrace: { ...TILTED, draw: 1, x: 0, y: 0 },
        zAxis: { x0: WIDE.ox, y0: WIDE.oy, x1: WIDE.ox, y1: WIDE.oy + Z_LEN, draw: 0 },
        zHead: { draw: 0 },
        lblZ: { text: L("Third quantity"), alpha: 0 },
        answer: { x: ANSWER_X, y: ANSWER_Y, text: L("Halved: error ÷{{a}}, ÷{{b}}, ÷{{c}}", { a: factorShown(0), b: factorShown(1), c: factorShown(2) }), alpha: 0 },
        ...keyE(),
        ...keyM(),
        ...keyR(),
      },
      cues: [
        ...cameraTo(["loop", "spiral", "midTrace", "fourTrace"], WIDE, 0, TILTED),
        ...cameraTo(["loop", "spiral", "midTrace", "fourTrace"], TILTED, TILT_AT, WIDE),
        grow("zAxis", "draw", 1, TILT_AT + TILT_OVER, GROW_OVER),
        grow("zHead", "draw", 1, TILT_AT + TILT_OVER + GROW_OVER, SHOW_OVER),
        appear("answer", ANSWER_AT),
        appear("lblZ", TILT_AT + TILT_OVER + GROW_OVER),
      ],
    }),
  ],
  acts: {
    piece: {
      start: 0,
      pose: (v: number) => ({ euler1: { len: lerp(SHORT, 1, v), next: v } }),
    },
    halve: { start: 0, pose: (v: number) => moreColumns(v) },
    aim: { start: AIM_START, pose: (index: number) => costPose(index) },
  },
  links: [
    { item: "orbit", prop: "x", of: (read) => dotOn(read, "orbit")[0] },
    { item: "orbit", prop: "y", of: (read) => dotOn(read, "orbit")[1] },
    { item: "swung", prop: "x", of: (read) => dotOn(read, "swung")[0] },
    { item: "swung", prop: "y", of: (read) => dotOn(read, "swung")[1] },
    { item: "nE", prop: "value", of: (read) => (read.value("most", "value") * read.value("barE", "height")) / FULL },
    { item: "nR", prop: "value", of: (read) => (read.value("most", "value") * read.value("barR", "height")) / FULL },
    { item: "nE", prop: "y", of: (read) => BASE_Y + read.value("barE", "height") + NUM_LIFT },
    { item: "nR", prop: "y", of: (read) => BASE_Y + read.value("barR", "height") + NUM_LIFT },
  ],
});
