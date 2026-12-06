import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { lerp } from "@/scenes/kit";
import { arrowOf } from "@/scenes/stage/arrow";
import { defineScene } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import { graphOf, graphPoint, trailOf } from "@/scenes/stage/graph";
import { herdOf } from "@/scenes/stage/herd";
import { dotOf, frameOf, labelOf, numberOf, pathOf, scaleOf, segmentOf } from "@/scenes/stage/items";
import { GROW, SPREAD, strokesOf } from "@/scenes/stage/strokes";
import { swingAt, swingItem } from "@/scenes/stage/swing";
import type { Cue, CustomItem, Read } from "@/scenes/stage/types";
import { FRICTION, LOOP_FROM, PUSH, PUSHED, SPAN, dampedAt, dampedField, drivenAt, drivenField, drivenPeriod, huntAt, huntField, traceOf } from "@/systems/phasepath";

// the time of the swing that passes in one second of the story, and the turn of the loop of the swing without friction
const RATE = 2;
const TURN = 2 * Math.PI;
// seconds from the entry of a step: when the runs and drawings begin, and when the words that come in wait for the old ones to go
const BEGIN = 0.5;
const LATE = 0.6;
const POINT_OVER = 0.3;

// the plane of states: its centre and half its side on the stage, and the state shown at its edge for each rule
const PCX = 76;
const PCY = 38;
const PHALF = 20;
const EXT_SWING = 2.3;
const EXT_DRIVEN = 3.4;
const HARES = { x0: -0.5, x1: 8, y0: -0.5, y1: 5 };
const PLANE_LEFT = PCX - PHALF;
const PLANE_BOTTOM = PCY - PHALF;
const PLANE_TOP = PCY + PHALF;
const PLANE_RIGHT = PCX + PHALF;
const NAME_DROP = 5;

// the starts: of the self-driven swing, inside and outside its loop, and of the hares and lynxes
const INSIDE: Point = [1, 0];
// a path of the self-driven swing is drawn this long behind its point, so a settled picture shows the loop alone
const TRAIL_TIME = 10;
// the words that name the two starts, in the colours of their paths, at the left of the plane
const LEGEND = { x: 4, yFirst: 48, ySecond: 36 };
const OUTSIDE: Point = [3, -2.5];
const HUNT_START: Point = [5, 1];

// what the readers can place on the plane of the click step: the most starts kept, the places the button uses, and the grid a start is kept on
export const KEEP = 4;
export const PLACES: Point[] = [[-1.4, -1.5], [1.2, 1.7], [2, 0.4], [-2, -0.3], [0.5, -2], [-0.6, 1.9]];
const REACH = 0.95;
const GRID_STEP = 0.1;
const GRID_COUNT = Math.round((2 * EXT_SWING) / GRID_STEP) + 1;
export const FRICTION_RANGE = { min: 0, max: 1, step: 0.05 };

// the swing: where it stands on the steps that follow the first, and its size; the angle a state of position 1 turns the rope by
const SWING_X = 14;
const SWING_K = 0.7;
const REST_X = 16;
const MOVING_X = 50;
const ANGLE = 0.45;
const PULL_K = 2.5;
const PULL_WEIGHT = 2;
const COUNT_Y = 40;

// the words and numbers under the two swings of the first step
const WORD_Y = 45;
const POS_Y = 39;
const SPD_Y = 33;

// the chain of the second step: the three words at the right, the arrows between them, and the shares the words shine at
const CHAIN_X = 62;
const CHAIN_ARROW_X = 66;
const CHAIN_Y = [56, 42, 28];
const CHAIN_AFTER = 0.6;
const PULL_LABEL = { x: 2, y: 40 };
const LEVEL_STEP = 0.01;
const CHAIN_ROUND = 0.9;
const CHAIN_TURNS = 3;
const SHINE_OVER = 0.25;
const ROW_GAP = 4;

// the graphs against time: the boxes of the two graphs, the time they show, the largest value, and the sizes of what marks the moment
const GRAPH_SPAN = 2 * TURN;
const GRAPH_TOP = PUSH * 1.15;
const GRAPH_BOX = { x0: 28, x1: 52 };
const POS_BOX = { y0: 44, y1: 64 };
const SPD_BOX = { y0: 12, y1: 32 };
const DIM = 0.5;
const GRAPH_WEIGHT = 2;
const MARK_SIZE = 3;
const CURSOR_SIZE = 4;
const NAME_X = 57;
const GRAPH_NAME_Y = [58, 22];
const TIME_LABEL = { x: 52, y: 38 };
const FAR_AT = TURN / 4;
const BOTTOM_AT = TURN / 2;

// the weights of lines and the radii of dots
const THIN = 1;
const PATH_WEIGHT = 2;
const POINT_SIZE = 5;
const RUN_SIZE = 4;
const REST_SIZE = 6;
const START_SIZE = 3;

// the strokes of the plane: the grid, and the reveal at which all of them are in
const GRID = 12;
const ALL_IN = SPREAD + GROW;
const STROKES_OVER = 2.5;
const TRACE_STEP = 0.08;
const ORDER_STEP = 0.16;

// the herd of the hares step: the rows at the left, and the height of the words over them
const HERD = { x: 6, yFirst: 48, ySecond: 36, gap: 4, most: 8, size: 3 };
const HERD_LABEL_RISE = 6;

// the small planes of the last step: their centres, half sides and the heights of the words under them
const MINI_Y = 38;
const MINI_HALF = 18;
const MINI_LEFT = 26;
const MINI_RIGHT = 74;
const CAPTION_Y = 8;
const ANSWER_Y = 68;
const CENTRE_X = 50;

// the time of the swing each run goes to
const SLOW_RATE = 0.5;
const FAST_RATE = 3;
const ENDS = { two: TURN / 8, chain: CHAIN_TURNS * TURN, graphs: GRAPH_SPAN, point: GRAPH_SPAN, loop: 3 * TURN, friction: 20, pieces: 16, click: 16, pumped: 24, hares: 24 };

const stagePlane = (ext: number) => (p: Point): Point => [PCX + (p[0] / ext) * PHALF, PCY + (p[1] / ext) * PHALF];
const onSwingPlane = stagePlane(EXT_SWING);
const onDrivenPlane = stagePlane(EXT_DRIVEN);
const onDrivenPlaneAt = (p: Point) => ({ x: onDrivenPlane(p)[0], y: onDrivenPlane(p)[1] });
const onHuntPlane =(p: Point): Point => [PLANE_LEFT + ((p[0] - HARES.x0) / (HARES.x1 - HARES.x0)) * 2 * PHALF, PLANE_BOTTOM + ((p[1] - HARES.y0) / (HARES.y1 - HARES.y0)) * 2 * PHALF];
/** a state of a small plane on the stage: the centre of the plane across, the half side, the state at its edge */
const inMini = (cx: number, ext: number) => (p: Point): Point => [cx + (p[0] / ext) * MINI_HALF, MINI_Y + (p[1] / ext) * MINI_HALF];

/** the start of a placed state kept on a grid: 0 for none, else a whole number that names its cell */
export const slotOf = (p: Point): number => {
  const cell = (v: number) => Math.round((v + EXT_SWING) / GRID_STEP);
  return 1 + cell(p[0]) + cell(p[1]) * GRID_COUNT;
};
/** the state a slot names */
export const startOf = (slot: number): Point => [((slot - 1) % GRID_COUNT) * GRID_STEP - EXT_SWING, Math.floor((slot - 1) / GRID_COUNT) * GRID_STEP - EXT_SWING];
/** a pointer on the stage as the slot of a state of the plane, held inside it, or null off the plane */
export function slotAt(sx: number, sy: number): number | null {
  const u = (sx - PCX) / PHALF;
  const w = (sy - PCY) / PHALF;
  if (Math.abs(u) > 1 || Math.abs(w) > 1) return null;
  const r = Math.hypot(u, w);
  const k = r > REACH ? REACH / r : 1;
  return slotOf([u * k * EXT_SWING, w * k * EXT_SWING]);
}

const unit = (p: Point): Point => {
  const r = Math.hypot(p[0], p[1]);
  return r > 0 ? [p[0] / r, p[1] / r] : [0, 0];
};
const mixDir = (a: Point, b: Point, k: number): Point => unit([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]);

/** the direction on the stage of the rule of each of the three planes at a place given as its offset from the centre of the plane */
function directionAt(mix: number, ext: number, at: Point): Point {
  const state: Point = [(at[0] / PHALF) * ext, (at[1] / PHALF) * ext];
  const swing = unit(dampedField(FRICTION)(state, 0) as Point);
  const driven = unit(drivenField(state, 0) as Point);
  const prey: Point = [HARES.x0 + ((at[0] / PHALF + 1) / 2) * (HARES.x1 - HARES.x0), HARES.y0 + ((at[1] / PHALF + 1) / 2) * (HARES.y1 - HARES.y0)];
  const rate = huntField(prey, 0);
  const hunt = unit([rate[0] / (HARES.x1 - HARES.x0), rate[1] / (HARES.y1 - HARES.y0)]);
  return mix <= 1 ? mixDir(swing, driven, mix) : mixDir(driven, hunt, mix - 1);
}

/** how soon the stroke of each cell of the plane comes in: the cells along the spiral of the swing first */
const strokeOrder = (): number[] => {
  const spiral = traceOf((u) => dampedAt(FRICTION, PUSHED, u), 0, SPAN, ORDER_STEP);
  const cell = (2 * EXT_SWING) / GRID;
  const near: number[] = [];
  for (let i = 0; i < GRID; i += 1) {
    for (let j = 0; j < GRID; j += 1) {
      const p: Point = [-EXT_SWING + cell * (i + 1 / 2), -EXT_SWING + cell * (j + 1 / 2)];
      near.push(spiral.reduce((m, s) => Math.min(m, Math.hypot(s[0] - p[0], s[1] - p[1])), Infinity));
    }
  }
  const far = Math.max(...near);
  return near.map((d) => d / far);
};
const ORDER = strokeOrder();

const clockItem: CustomItem<"tau"> = { kind: "custom", props: ["tau"], draw: () => {} };
const lawItem: CustomItem<"damp"> = { kind: "custom", props: ["damp"], draw: () => {} };

/** a readout with one place; a value that rounds to zero never prints a minus sign */
const mark = (v: number) => {
  const text = v.toFixed(1);
  return text === "-0.0" ? "0.0" : text;
};
const positionOf = (v: number) => L("Position: {{n}}", { n: mark(v) });
const speedOf = (v: number) => L("Speed: {{n}}", { n: mark(v) });
const swingsOf = (v: number) => L("Swings: {{n}}", { n: Math.floor(v) });
type Spiral = Record<"x0" | "y0" | "up", number>;
const spiralOf = (p: Spiral) => traceOf((u: number) => onSwingPlane(dampedAt(FRICTION, [p.x0, p.y0], u)), 0, p.up, TRACE_STEP);

const items = {
  clockA: clockItem,
  clockB: clockItem,
  law: lawItem,

  // the two graphs of the swing against time, the lines that run along them, and the dots on them
  gPos: graphOf((t: number) => dampedAt(0, PUSHED, t)[0], GRAPH_SPAN, GRAPH_TOP, () => ONE, GRAPH_WEIGHT),
  gSpd: graphOf((t: number) => dampedAt(0, PUSHED, t)[1], GRAPH_SPAN, GRAPH_TOP, () => TWO, GRAPH_WEIGHT),
  lblGP: labelOf(() => MUTED, "left"),
  lblGS: labelOf(() => MUTED, "left"),
  lblTime: labelOf(() => MUTED, "right"),
  curP: segmentOf(() => MUTED, THIN),
  curS: segmentOf(() => MUTED, THIN),
  dP: dotOf(() => ONE),
  dS: dotOf(() => TWO),
  m1P: dotOf(() => INK),
  m1S: dotOf(() => INK),
  m2P: dotOf(() => INK),
  m2S: dotOf(() => INK),
  lblFar: labelOf(() => INK, "center", { of: "m1P", sides: ["above", "right above", "left above"] }),
  lblBottom: labelOf(() => INK, "center", { of: "m2S", sides: ["below", "right below", "left below"] }),

  // the plane: its two axes, their names, and the rule laid over it
  axX: scaleOf(() => MUTED, 2),
  axY: scaleOf(() => MUTED, 2),
  lblX: labelOf(() => MUTED, "right"),
  lblY: labelOf(() => MUTED, "left"),
  lblPlane: labelOf(() => INK, "right"),
  strokes: strokesOf({ cx: PCX, cy: PCY, half: PHALF, grid: GRID, order: () => ORDER, dirAt: directionAt }),

  // paths on the plane
  circle: trailOf(["from", "up"], (p: Record<"from" | "up", number>) => traceOf((u: number) => onSwingPlane(dampedAt(0, PUSHED, u)), p.from, p.up, TRACE_STEP), () => ONE, PATH_WEIGHT),
  spiral: trailOf(["up", "damp", "whole"], (p: Record<"up" | "damp" | "whole", number>) => traceOf((u: number) => onSwingPlane(dampedAt(p.damp, PUSHED, u)), 0, Math.min(p.up, SPAN), TRACE_STEP), () => ONE, PATH_WEIGHT),
  s0: trailOf(["x0", "y0", "up"], spiralOf, () => SKY, PATH_WEIGHT),
  s1: trailOf(["x0", "y0", "up"], spiralOf, () => SKY, PATH_WEIGHT),
  s2: trailOf(["x0", "y0", "up"], spiralOf, () => SKY, PATH_WEIGHT),
  s3: trailOf(["x0", "y0", "up"], spiralOf, () => SKY, PATH_WEIGHT),
  r0: dotOf(() => INK),
  r1: dotOf(() => INK),
  r2: dotOf(() => INK),
  r3: dotOf(() => INK),
  rest: dotOf(() => ONE),
  trIn: trailOf(["from", "up"], (p: Record<"from" | "up", number>) => traceOf((u: number) => onDrivenPlane(drivenAt(INSIDE, u)), p.from, p.up, TRACE_STEP), () => TWO, PATH_WEIGHT),
  trOut: trailOf(["from", "up"], (p: Record<"from" | "up", number>) => traceOf((u: number) => onDrivenPlane(drivenAt(OUTSIDE, u)), p.from, p.up, TRACE_STEP), () => SKY, PATH_WEIGHT),
  startIn: dotOf(() => TWO),
  startOut: dotOf(() => SKY),
  lblStartIn: labelOf(() => TWO, "left"),
  lblStartOut: labelOf(() => SKY, "left"),
  trHunt: trailOf(["up"], (p: Record<"up", number>) => traceOf((u: number) => onHuntPlane(huntAt(HUNT_START, u)), 0, p.up, TRACE_STEP), () => ONE, PATH_WEIGHT),

  // the points of the states
  pt: dotOf(() => INK),
  ptIn: dotOf(() => INK),
  ptOut: dotOf(() => INK),
  ptHunt: dotOf(() => INK),
  herd: herdOf({ ...HERD, first: () => ONE, second: () => TWO }),
  lblHares: labelOf(() => MUTED, "left"),
  lblLynx: labelOf(() => MUTED, "left"),
  herdAll: { kind: "group" as const, members: ["herd", "lblHares", "lblLynx"] as const },

  // the lines from the graphs to the axes of the plane
  gdP1: segmentOf(() => ONE, THIN),
  gdP2: segmentOf(() => ONE, THIN),
  gdS1: segmentOf(() => TWO, THIN),
  gdS2: segmentOf(() => TWO, THIN),

  // the swings, their words and numbers
  swingRest: swingItem,
  swing: swingItem,
  pull: arrowOf(() => SKY, PULL_WEIGHT),
  lblRest: labelOf(() => INK, "center"),
  lblMoving: labelOf(() => INK, "center"),
  posA: numberOf(() => INK, "center", positionOf),
  spdA: numberOf(() => INK, "center", speedOf),
  posB: numberOf(() => INK, "center", positionOf),
  spdB: numberOf(() => INK, "center", speedOf),
  count: numberOf(() => INK, "center", swingsOf),

  // the chain of the second step
  lblPull: labelOf(() => SKY, "left"),
  lblAcc: labelOf(() => INK, "left"),
  lblSpd: labelOf(() => INK, "left"),
  lblPos: labelOf(() => INK, "left"),
  chain1: arrowOf(() => MUTED, THIN),
  chain2: arrowOf(() => MUTED, THIN),

  // the small planes of the last step
  frameL: frameOf(() => MUTED, THIN),
  frameR: frameOf(() => MUTED, THIN),
  miniSpiral: pathOf(() => ONE, traceOf((u) => inMini(MINI_LEFT, EXT_SWING)(dampedAt(FRICTION, PUSHED, u)), 0, SPAN, ORDER_STEP), PATH_WEIGHT),
  miniLoop: pathOf(() => TWO, traceOf((u) => inMini(MINI_RIGHT, EXT_DRIVEN)(drivenAt(PUSHED, u)), LOOP_FROM, LOOP_FROM + drivenPeriod(), ORDER_STEP), PATH_WEIGHT),
  miniRest: dotOf(() => INK),
  lblPoint: labelOf(() => INK, "center"),
  lblLoop: labelOf(() => INK, "center"),
  lblAnswer: labelOf(() => INK, "center"),
};
type Is = typeof items;

/** the clock of a step: the item that counts its time, and the time it runs to */
const run = (item: "clockA" | "clockB", end: number, rate = RATE): Cue<Is> => ({ at: BEGIN, item, prop: "tau", to: end, over: end / rate });
const appear = (item: keyof Is & string, at: number, over = POINT_OVER): Cue<Is> => ({ at, item, prop: "alpha", to: 1, over }) as Cue<Is>;
/** the items that come in once the old ones have gone: they stand in the pose at no opacity and a cue brings them in */
const later = (...names: (keyof Is & string)[]): Cue<Is>[] => names.map((name) => appear(name, LATE));

/** the time the story has run on, the two clocks mixed by how much of each is shown, so the swing goes from one run to the next without a jump */
const shareOf = (read: Read<Is>) => {
  const a = read.alpha("clockA");
  const b = read.alpha("clockB");
  return a + b > 0 ? b / (a + b) : 0;
};
const timeOf = (read: Read<Is>) => lerp(read.value("clockA", "tau"), read.value("clockB", "tau"), shareOf(read));
/** a state worked out on each clock, mixed the same way */
const mixed = (read: Read<Is>, at: (tau: number) => Point): Point => {
  const [a, b] = [at(read.value("clockA", "tau")), at(read.value("clockB", "tau"))];
  const k = shareOf(read);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
};
const swingState = (read: Read<Is>): Point => mixed(read, (tau) => dampedAt(read.value("law", "damp"), PUSHED, tau));
const drivenState = (read: Read<Is>, start: Point): Point => mixed(read, (tau) => drivenAt(start, tau));
const huntState = (read: Read<Is>): Point => mixed(read, (tau) => huntAt(HUNT_START, tau));

const graphPose = (rows: { y0: number; y1: number }, alpha = 1) => ({ ...GRAPH_BOX, ...rows, alpha });
const graphNow = (read: Read<Is>, item: "gPos" | "gSpd", t: number, value: number): Point =>
  graphPoint({ x0: read.value(item, "x0"), x1: read.value(item, "x1"), y0: read.value(item, "y0"), y1: read.value(item, "y1") }, GRAPH_SPAN, GRAPH_TOP, t, value);
const graphTime = (read: Read<Is>) => Math.min(timeOf(read), GRAPH_SPAN);
const farOf = (read: Read<Is>, item: "gPos" | "gSpd", t: number, which: number): Point => graphNow(read, item, t, dampedAt(0, PUSHED, t)[which]);

const axesPose = (grow: number) => ({
  axX: { x0: PLANE_LEFT, y0: PLANE_BOTTOM, x1: PLANE_RIGHT, y1: PLANE_BOTTOM, draw: grow },
  axY: { x0: PLANE_LEFT, y0: PLANE_BOTTOM, x1: PLANE_LEFT, y1: PLANE_TOP, draw: grow },
});
const namesPose = (alpha: number, across = L("Position"), up = L("Speed")) => ({
  lblX: { x: PLANE_RIGHT, y: PLANE_BOTTOM - NAME_DROP, text: across, alpha },
  lblY: { x: PLANE_LEFT, y: PLANE_TOP + NAME_DROP, text: up, alpha },
});
const swingPose = (x: number, arrow = 1) => ({ swing: { x, k: SWING_K, arrow } });
const strokesPose = (reveal: number, mix: number, ext: number) => ({ strokes: { reveal, mix, ext } });

/** the three words of the chain shine one after another, a few times round; every round has its own levels, so each cue of a word stands apart from the others */
const shine = (): Cue<Is>[] =>
  Array.from({ length: CHAIN_TURNS }, (_, round) =>
    (["lblAcc", "lblSpd", "lblPos"] as const).flatMap((item, k): Cue<Is>[] => {
      const at = LATE + (round * CHAIN_Y.length + k) * CHAIN_ROUND;
      const up: Cue<Is> = { at, item, prop: "alpha", to: 1 - round * LEVEL_STEP, over: SHINE_OVER };
      // the last word stays lit, so the settled picture shows where the shine stopped
      const final = round === CHAIN_TURNS - 1 && k === CHAIN_Y.length - 1;
      return final ?[up] : [up, { at: at + CHAIN_ROUND, item, prop: "alpha", to: CHAIN_AFTER + round * LEVEL_STEP, over: SHINE_OVER }];
    }),
  ).flat();

const slotPose = (j: number) => (v: number) => {
  const [x0, y0] = v > 0 ? startOf(v) : [0, 0];
  const at = v > 0 ? onSwingPlane([x0, y0]) : [0, 0];
  const shown = v > 0 ? 1 : 0;
  const trail = { x0, y0, up: SPAN, alpha: shown };
  const ring = { x: at[0], y: at[1], size: START_SIZE, alpha: shown };
  return j === 0 ? { s0: trail, r0: ring } : j === 1 ? { s1: trail, r1: ring } : j === 2 ? { s2: trail, r2: ring } : { s3: trail, r3: ring };
};

export const scene = defineScene({
  items,
  steps: [
    {
      id: "two",
      pose: {
        clockA: { tau: 0 },
        law: { damp: 0 },
        swingRest: { x: REST_X, k: SWING_K, ang: 0, vel: 0, arrow: 0 },
        swing: { x: MOVING_X, k: SWING_K, arrow: 1 },
        lblRest: { x: REST_X, y: WORD_Y, text: L("At rest"), alpha: 0 },
        lblMoving: { x: MOVING_X, y: WORD_Y, text: L("Moving"), alpha: 0 },
        posA: { x: REST_X, y: POS_Y, value: 0, alpha: 0 },
        spdA: { x: REST_X, y: SPD_Y, value: 0, alpha: 0 },
        posB: { x: MOVING_X, y: POS_Y, alpha: 0 },
        spdB: { x: MOVING_X, y: SPD_Y, alpha: 0 },
      },
      cues: [run("clockA", ENDS.two, SLOW_RATE), ...later("lblRest", "lblMoving", "posA", "spdA", "posB", "spdB")],
    },
    {
      id: "chain",
      pose: {
        clockB: { tau: 0 },
        law: { damp: 0 },
        ...swingPose(SWING_X),
        pull: {},
        lblPull: { x: PULL_LABEL.x, y: PULL_LABEL.y, text: L("Pull of gravity"), alpha: 0 },
        lblAcc: { x: CHAIN_X, y: CHAIN_Y[0], text: L("Acceleration"), alpha: 0 },
        lblSpd: { x: CHAIN_X, y: CHAIN_Y[1], text: L("Speed"), alpha: 0 },
        lblPos: { x: CHAIN_X, y: CHAIN_Y[2], text: L("Position"), alpha: 0 },
        chain1: { x0: CHAIN_ARROW_X, y0: CHAIN_Y[0] - ROW_GAP, x1: CHAIN_ARROW_X, y1: CHAIN_Y[1] + ROW_GAP },
        chain2: { x0: CHAIN_ARROW_X, y0: CHAIN_Y[1] - ROW_GAP, x1: CHAIN_ARROW_X, y1: CHAIN_Y[2] + ROW_GAP },
      },
      cues: [run("clockB", ENDS.chain), ...later("lblPull"), ...shine()],
    },
    {
      id: "graphs",
      pose: {
        clockA: { tau: 0 },
        law: { damp: 0 },
        ...swingPose(SWING_X),
        gPos: graphPose(POS_BOX),
        gSpd: graphPose(SPD_BOX),
        lblGP: { x: NAME_X, y: GRAPH_NAME_Y[0], text: L("Position"), alpha: 0 },
        lblGS: { x: NAME_X, y: GRAPH_NAME_Y[1], text: L("Speed"), alpha: 0 },
        lblTime: { x: TIME_LABEL.x, y: TIME_LABEL.y, text: L("Time"), alpha: 0 },
        curP: { y0: POS_BOX.y0, y1: POS_BOX.y1 },
        curS: { y0: SPD_BOX.y0, y1: SPD_BOX.y1 },
        dP: { size: CURSOR_SIZE },
        dS: { size: CURSOR_SIZE },
        m1P: { size: MARK_SIZE },
        m1S: { size: MARK_SIZE },
        m2P: { size: MARK_SIZE },
        m2S: { size: MARK_SIZE },
        lblFar: { text: L("Farthest out"), alpha: 0 },
        lblBottom: { text: L("At the bottom"), alpha: 0 },
      },
      cues: [run("clockA", ENDS.graphs), ...later("lblGP", "lblGS", "lblTime", "lblFar", "lblBottom")],
    },
    {
      id: "point",
      pose: {
        clockB: { tau: 0 },
        law: { damp: 0 },
        ...swingPose(SWING_X),
        gPos: graphPose(POS_BOX, DIM),
        gSpd: graphPose(SPD_BOX, DIM),
        dP: { size: CURSOR_SIZE },
        dS: { size: CURSOR_SIZE },
        ...axesPose(0),
        ...namesPose(0),
        pt: { size: POINT_SIZE, alpha: 0 },
        gdP1: { alpha: 0 },
        gdP2: { alpha: 0 },
        gdS1: { alpha: 0 },
        gdS2: { alpha: 0 },
      },
      cues: [
        run("clockB", ENDS.point),
        { at: BEGIN, item: "axX", prop: "draw", to: 1, over: 1 },
        { at: BEGIN, item: "axY", prop: "draw", to: 1, over: 1 },
        appear("lblX", BEGIN + 1),
        appear("lblY", BEGIN + 1),
        appear("gdP1", BEGIN + 1),
        appear("gdP2", BEGIN + 1),
        appear("gdS1", BEGIN + 1),
        appear("gdS2", BEGIN + 1),
        appear("pt", BEGIN + 1),
      ],
    },
    {
      id: "loop",
      pose: {
        clockA: { tau: 0 },
        law: { damp: 0 },
        ...swingPose(SWING_X),
        ...axesPose(1),
        ...namesPose(1),
        circle: {},
        pt: { size: POINT_SIZE },
        count: { x: SWING_X, y: COUNT_Y, alpha: 0 },
      },
      cues: [run("clockA", ENDS.loop), ...later("count")],
    },
    {
      id: "friction",
      pose: {
        clockB: { tau: 0 },
        law: { damp: FRICTION },
        ...swingPose(SWING_X),
        ...axesPose(1),
        ...namesPose(1),
        spiral: {},
        pt: { size: POINT_SIZE },
      },
      cues: [run("clockB", ENDS.friction)],
      acts: ["friction"],
    },
    {
      id: "pieces",
      pose: {
        clockA: { tau: 0 },
        law: { damp: FRICTION },
        ...swingPose(SWING_X),
        ...axesPose(1),
        ...namesPose(1),
        ...strokesPose(0, 0, EXT_SWING),
        spiral: { whole: 1 },
        pt: { size: POINT_SIZE },
        lblPlane: { x: PLANE_RIGHT, y: PLANE_TOP + NAME_DROP, text: L("Phase plane"), alpha: 0 },
      },
      cues: [run("clockA", ENDS.pieces), { at: BEGIN, item: "strokes", prop: "reveal", to: ALL_IN, over: STROKES_OVER }, appear("lblPlane", BEGIN + STROKES_OVER)],
    },
    {
      id: "click",
      pose: {
        clockB: { tau: 0 },
        law: { damp: FRICTION },
        ...swingPose(SWING_X),
        ...axesPose(1),
        ...namesPose(1),
        ...strokesPose(ALL_IN, 0, EXT_SWING),
        spiral: { whole: 1 },
        pt: { size: POINT_SIZE },
        lblPlane: { x: PLANE_RIGHT, y: PLANE_TOP + NAME_DROP, text: L("Phase plane") },
        rest: { x: PCX, y: PCY, size: REST_SIZE, alpha: 0 },
      },
      cues: [run("clockB", ENDS.click), appear("rest", BEGIN + STROKES_OVER)],
      acts: ["click", "s0", "s1", "s2", "s3"],
    },
    {
      id: "pumped",
      pose: {
        clockA: { tau: 0 },
        ...axesPose(1),
        ...namesPose(1),
        ...strokesPose(ALL_IN, 1, EXT_DRIVEN),
        lblPlane: { x: PLANE_RIGHT, y: PLANE_TOP + NAME_DROP, text: L("Phase plane") },
        trIn: {},
        trOut: {},
        ptIn: { size: RUN_SIZE },
        ptOut: { size: RUN_SIZE },
        startIn: { ...onDrivenPlaneAt(INSIDE), size: START_SIZE },
        startOut: { ...onDrivenPlaneAt(OUTSIDE), size: START_SIZE },
        lblStartIn: { x: LEGEND.x, y: LEGEND.yFirst, text: L("Start inside"), alpha: 0 },
        lblStartOut: { x: LEGEND.x, y: LEGEND.ySecond, text: L("Start outside"), alpha: 0 },
      },
      cues: [run("clockA", ENDS.pumped, FAST_RATE), ...later("lblStartIn", "lblStartOut")],
    },
    {
      id: "hares",
      pose: {
        clockB: { tau: 0 },
        ...axesPose(1),
        ...namesPose(1, L("Hares"), L("Lynxes")),
        ...strokesPose(ALL_IN, 1, EXT_DRIVEN),
        herdAll: { alpha: 0 },
        lblHares: { x: HERD.x, y: HERD.yFirst + HERD_LABEL_RISE, text: L("Hares") },
        lblLynx: { x: HERD.x, y: HERD.ySecond + HERD_LABEL_RISE, text: L("Lynxes") },
        herd: {},
        trHunt: {},
        ptHunt: { size: RUN_SIZE },
      },
      cues: [run("clockB", ENDS.hares), ...later("herdAll")],
      acts: ["hares"],
    },
    {
      id: "next",
      pose: {
        frameL: { x0: MINI_LEFT - MINI_HALF, y0: MINI_Y - MINI_HALF, x1: MINI_LEFT + MINI_HALF, y1: MINI_Y + MINI_HALF, alpha: 0 },
        frameR: { x0: MINI_RIGHT - MINI_HALF, y0: MINI_Y - MINI_HALF, x1: MINI_RIGHT + MINI_HALF, y1: MINI_Y + MINI_HALF, alpha: 0 },
        miniSpiral: { alpha: 0 },
        miniLoop: { alpha: 0 },
        miniRest: { x: MINI_LEFT, y: MINI_Y, size: REST_SIZE, alpha: 0 },
        lblPoint: { x: MINI_LEFT, y: CAPTION_Y, text: L("Attractor: a point"), alpha: 0 },
        lblLoop: { x: MINI_RIGHT, y: CAPTION_Y, text: L("Attractor: a loop"), alpha: 0 },
        lblAnswer: { x: CENTRE_X, y: ANSWER_Y, text: L("Answer: a point or a loop"), alpha: 0 },
      },
      cues: later("frameL", "frameR", "miniSpiral", "miniLoop", "miniRest", "lblPoint", "lblLoop", "lblAnswer"),
    },
  ],
  acts: {
    friction: { start: FRICTION, pose: (damp: number) => ({ law: { damp } }) },
    click: { start: 0, pose: () => ({}) },
    s0: { start: 0, pose: slotPose(0) },
    s1: { start: 0, pose: slotPose(1) },
    s2: { start: 0, pose: slotPose(2) },
    s3: { start: 0, pose: slotPose(3) },
    hares: {
      start: 1,
      pose: (shown: number) => ({
        strokes: { mix: 1 + shown },
        lblX: { text: shown > 0 ? L("Hares") : L("Position") },
        lblY: { text: shown > 0 ? L("Lynxes") : L("Speed") },
        lblHares: { alpha: shown },
        lblLynx: { alpha: shown },
        herd: { alpha: shown },
        trHunt: { alpha: shown },
        ptHunt: { alpha: shown },
        trIn: { alpha: 1 - shown },
        trOut: { alpha: 1 - shown },
        ptIn: { size: RUN_SIZE, alpha: 1 - shown },
        ptOut: { size: RUN_SIZE, alpha: 1 - shown },
      }),
    },
  },
  links: [
    { item: "pt", prop: "x", of: (read) => onSwingPlane(swingState(read))[0] },
    { item: "pt", prop: "y", of: (read) => onSwingPlane(swingState(read))[1] },
    { item: "swing", prop: "ang", of: (read) => ANGLE * swingState(read)[0] },
    { item: "swing", prop: "vel", of: (read) => swingState(read)[1] },
    { item: "posB", prop: "value", of: (read) => swingState(read)[0] },
    { item: "spdB", prop: "value", of: (read) => swingState(read)[1] },
    { item: "count", prop: "value", of: (read) => timeOf(read) / TURN },
    { item: "circle", prop: "up", of: (read) => timeOf(read) },
    { item: "circle", prop: "from", of: (read) => Math.max(0, timeOf(read) - TURN) },
    { item: "spiral", prop: "damp", of: (read) => read.value("law", "damp") },
    { item: "spiral", prop: "up", of: (read) => lerp(timeOf(read), SPAN, read.value("spiral", "whole")) },
    { item: "pull", prop: "x0", of: (read) => seatOfSwing(read)[0] },
    { item: "pull", prop: "y0", of: (read) => seatOfSwing(read)[1] },
    { item: "pull", prop: "x1", of: (read) => seatOfSwing(read)[0] + pullOf(read)[0] },
    { item: "pull", prop: "y1", of: (read) => seatOfSwing(read)[1] + pullOf(read)[1] },

    { item: "curP", prop: "x0", of: (read) => graphNow(read, "gPos", graphTime(read), 0)[0] },
    { item: "curP", prop: "x1", of: (read) => graphNow(read, "gPos", graphTime(read), 0)[0] },
    { item: "curS", prop: "x0", of: (read) => graphNow(read, "gSpd", graphTime(read), 0)[0] },
    { item: "curS", prop: "x1", of: (read) => graphNow(read, "gSpd", graphTime(read), 0)[0] },
    { item: "dP", prop: "x", of: (read) => graphNow(read, "gPos", graphTime(read), swingState(read)[0])[0] },
    { item: "dP", prop: "y", of: (read) => graphNow(read, "gPos", graphTime(read), swingState(read)[0])[1] },
    { item: "dS", prop: "x", of: (read) => graphNow(read, "gSpd", graphTime(read), swingState(read)[1])[0] },
    { item: "dS", prop: "y", of: (read) => graphNow(read, "gSpd", graphTime(read), swingState(read)[1])[1] },
    { item: "m1P", prop: "x", of: (read) => farOf(read, "gPos", FAR_AT, 0)[0] },
    { item: "m1P", prop: "y", of: (read) => farOf(read, "gPos", FAR_AT, 0)[1] },
    { item: "m1S", prop: "x", of: (read) => farOf(read, "gSpd", FAR_AT, 1)[0] },
    { item: "m1S", prop: "y", of: (read) => farOf(read, "gSpd", FAR_AT, 1)[1] },
    { item: "m2P", prop: "x", of: (read) => farOf(read, "gPos", BOTTOM_AT, 0)[0] },
    { item: "m2P", prop: "y", of: (read) => farOf(read, "gPos", BOTTOM_AT, 0)[1] },
    { item: "m2S", prop: "x", of: (read) => farOf(read, "gSpd", BOTTOM_AT, 1)[0] },
    { item: "m2S", prop: "y", of: (read) => farOf(read, "gSpd", BOTTOM_AT, 1)[1] },

    // from each graph to its axis of the plane, and from the axis to the point
    { item: "gdP1", prop: "x0", of: (read) => read.value("dP", "x") },
    { item: "gdP1", prop: "y0", of: (read) => read.value("dP", "y") },
    { item: "gdP1", prop: "x1", of: (read) => read.value("pt", "x") },
    { item: "gdP1", prop: "y1", of: () => PLANE_BOTTOM },
    { item: "gdP2", prop: "x0", of: (read) => read.value("pt", "x") },
    { item: "gdP2", prop: "y0", of: () => PLANE_BOTTOM },
    { item: "gdP2", prop: "x1", of: (read) => read.value("pt", "x") },
    { item: "gdP2", prop: "y1", of: (read) => read.value("pt", "y") },
    { item: "gdS1", prop: "x0", of: (read) => read.value("dS", "x") },
    { item: "gdS1", prop: "y0", of: (read) => read.value("dS", "y") },
    { item: "gdS1", prop: "x1", of: () => PLANE_LEFT },
    { item: "gdS1", prop: "y1", of: (read) => read.value("pt", "y") },
    { item: "gdS2", prop: "x0", of: () => PLANE_LEFT },
    { item: "gdS2", prop: "y0", of: (read) => read.value("pt", "y") },
    { item: "gdS2", prop: "x1", of: (read) => read.value("pt", "x") },
    { item: "gdS2", prop: "y1", of: (read) => read.value("pt", "y") },

    { item: "trIn", prop: "up", of: (read) => timeOf(read) },
    { item: "trIn", prop: "from", of: (read) => Math.max(0, timeOf(read) - TRAIL_TIME) },
    { item: "trOut", prop: "up", of: (read) => timeOf(read) },
    { item: "trOut", prop: "from", of: (read) => Math.max(0, timeOf(read) - TRAIL_TIME) },
    { item: "ptIn", prop: "x", of: (read) => onDrivenPlane(drivenState(read, INSIDE))[0] },
    { item: "ptIn", prop: "y", of: (read) => onDrivenPlane(drivenState(read, INSIDE))[1] },
    { item: "ptOut", prop: "x", of: (read) => onDrivenPlane(drivenState(read, OUTSIDE))[0] },
    { item: "ptOut", prop: "y", of: (read) => onDrivenPlane(drivenState(read, OUTSIDE))[1] },
    { item: "trHunt", prop: "up", of: (read) => timeOf(read) },
    { item: "ptHunt", prop: "x", of: (read) => onHuntPlane(huntState(read))[0] },
    { item: "ptHunt", prop: "y", of: (read) => onHuntPlane(huntState(read))[1] },
    { item: "herd", prop: "first", of: (read) => huntState(read)[0] },
    { item: "herd", prop: "second", of: (read) => huntState(read)[1] },
  ],
});

/** the seat of the swing in the picture */
function seatOfSwing(read: Read<Is>): Point {
  return swingAt({ x: read.value("swing", "x"), k: read.value("swing", "k"), ang: read.value("swing", "ang"), vel: read.value("swing", "vel"), arrow: 0 }).seat;
}
/** the pull of the rope on the seat, back towards the lowest place: along the way the seat moves, against the position */
function pullOf(read: Read<Is>): Point {
  const ang = read.value("swing", "ang");
  const len = (-PULL_K * ang * read.value("swing", "k")) / ANGLE;
  return [Math.cos(ang) * len, Math.sin(ang) * len];
}
