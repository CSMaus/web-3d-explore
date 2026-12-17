import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { lerp } from "@/scenes/kit";
import { arrowOf } from "@/scenes/stage/arrow";
import { defineScene } from "@/scenes/stage/engine";
import { TICK_EVERY, YEARS, bracketOf, waveOf, yearsOf } from "@/scenes/stage/furs";
import type { Point } from "@/scenes/stage/geometry";
import { graphOf, graphPoint } from "@/scenes/stage/graph";
import { herdOf } from "@/scenes/stage/herd";
import { dotOf, frameOf, labelOf, numberOf, pathOf, scaleOf, segmentOf } from "@/scenes/stage/items";
import { markedTrail, movedOf, planeStrokes, zeroMarked } from "@/scenes/stage/plane";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Lazy } from "@/scenes/stage/prepare";
import { GROW, SPREAD } from "@/scenes/stage/strokes";
import { swingAt, swingItem } from "@/scenes/stage/swing";
import type { Cue, CustomItem, Pose, Read } from "@/scenes/stage/types";
import { FRICTION, LOOP_FROM, PUSH, PUSHED, SPAN, dampedAt, dampedField, drivenAt, drivenField, drivenPeriod, huntAt, huntField, huntPeriod, traceOf } from "@/systems/phasepath";

// the time of the swing that passes in one second of the story, and the turn of the loop of the swing without friction
const RATE = 2;
const TURN = 2 * Math.PI;
// seconds from the entry of a step: when the runs and drawings begin, and when the words that come in wait for the old ones to go
const BEGIN = 0.5;
const LATE = 0.6;
const POINT_OVER = 0.3;
const HALF = 0.5;

// the stage of a wide screen: wider than the old stage, as the canvas is; and the stage of a phone, a square
const WIDE_STAGE = { w: 130, h: 75 };
const NARROW_STAGE = { w: 100, h: 100 };

// the state shown at the edge of the plane for each rule
const EXT_SWING = 2.3;
const EXT_DRIVEN = 3.4;
const HARES = { x0: -0.5, x1: 8, y0: -0.5, y1: 5 };

// the starts: of the self-driven swing, inside and outside its loop, and of the hares and lynxes
const INSIDE: Point = [1, 0];
const OUTSIDE: Point = [3, -2.5];
const HUNT_START: Point = [5, 1];

// what the readers can place on the plane of the click step: the most starts kept, the places the button uses, and the grid a start is kept on
export const KEEP = 4;
export const PLACES: Point[] = [[-1.4, -1.5], [1.2, 1.7], [2, 0.4], [-2, -0.3], [0.5, -2], [-0.6, 1.9]];
const REACH = 0.95;
const GRID_STEP = 0.1;
const GRID_COUNT = Math.round((2 * EXT_SWING) / GRID_STEP) + 1;
export const FRICTION_RANGE = { min: 0, max: 1, step: 0.05 };

// the angle a state of position 1 turns the rope by, the pull arrow, and the swings kept in the number counts
const ANGLE = 0.45;
const PULL_K = 2.5;
const PULL_WEIGHT = 2;

// the chain of the second step: the shares the words shine at
const CHAIN_AFTER = 0.6;
const LEVEL_STEP = 0.01;
const CHAIN_ROUND = 0.9;
const CHAIN_TURNS = 3;
const CHAIN_WORDS = 3;
const SHINE_OVER = 0.25;

// the graphs against time: the time they show, the largest value, and the sizes of what marks the moment
const GRAPH_SPAN = 2 * TURN;
const GRAPH_TOP = PUSH * 1.15;
const DIM = 0.5;
const GRAPH_WEIGHT = 2;
const MARK_SIZE = 3;
const CURSOR_SIZE = 4;
const FAR_AT = TURN / 4;
const BOTTOM_AT = TURN / 2;
// how far a name of a marked moment stands from its dot, in stage units
const NAME_GAP = 3;

// the clocks that go round: the swing's time runs this long, and starts again; the count, the click run, the pumped run and the hares run each have their own
const SPIN = GRAPH_SPAN;
const SPIN_SECONDS = SPIN / RATE;
const COUNT_ROUNDS = 3;
const COUNT_TURNS = COUNT_ROUNDS * (SPIN / TURN);
const COUNT_SECONDS = COUNT_ROUNDS * SPIN_SECONDS;
const CLICK_END = 16;
const CLICK_SECONDS = CLICK_END / RATE;
const PUMP_END = 24;
const FAST_RATE = 3;
const PUMP_SECONDS = PUMP_END / FAST_RATE;
// seconds one wave of the hares and lynxes takes on the picture, and the seconds the waves of the furs take to be drawn
const WAVE_SECONDS = 3;
const DRAW_SECONDS = 4;
const WAVES = YEARS / TICK_EVERY;
const HUNT_SECONDS = WAVES * WAVE_SECONDS;
// the hare and lynx waves: samples to a round, the margin left over the largest value, the wave the shift is marked on,
// the share of its box a peak stands at, the gap between the bracket and its words, and the step of the numbers up each side
const ROUND_SAMPLES = 200;
const MARGIN = 0.1;
const MARK_WAVE = 0;
const PEAK_AT = (1 + MARGIN) / (1 + 2 * MARGIN);
const HARE_STEP = 2;
const LYNX_STEP = 1;
// the hares and lynxes on the plane: the plane's range of lynxes, and the range the lynx wave takes in the model's own units
const LYNX_WAVE = { lo: 0.49, hi: 4.33 };

// the width a name of the bottom axis takes under the plane on a phone, the longest being "Position"
const ACROSS_WIDTH = 19.5;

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

// the herd of the hares step: the dots in a row, their gap and size, and the gap between the two rows
const HERD = { most: 8, gap: 2.5, size: 3 };
const HERD_ROWS = 10;

// the small planes of the last step: their half side, the places their paths are worked out at, and the height of their centre
const MINI_HALF = 18;
const MINI_LEFT = 30;
const MINI_RIGHT = 100;
const MINI_Y = 38;

// the time of the swing each run goes to
const ENDS = { friction: 20, pieces: 16 };

type Plane = { cx: number; cy: number; hf: number };
type Rows = { y0: number; y1: number };
type Box = { x0: number; x1: number; y0: number; y1: number };
type Ends = { x0: number; y0: number; x1: number; y1: number };
/** where a swing hangs: its place across, its size, and how far its beam is raised from the place the swing is drawn at */
type Hung = { x: number; k: number; dy: number };

/** where everything stands on the stage, wide and narrow: the swings, the graphs, the planes, the herd, the furs; the narrow stage keeps its zones one under another */
type Geo = {
  // the names of a plane stand this far above it, and this far right of the end of its bottom axis; where there is no room
  // right of it, the name of the bottom axis stands under the end of the axis, this far down, with its right end level with the axis
  drop: number;
  side: number;
  under: number | null;
  two: { moving: Hung; rest: Hung; label: number; pos: number; spd: number };
  chain: { swing: Hung; pull: { drop: number; least: number; most: number }; words: [Point, Point, Point]; arrows: [Ends, Ends] };
  graphs: { swing: Hung; pos: Box; spd: Box; namePos: Point; nameSpd: Point; time: Point };
  // a swing that stays where the graphs step left it but is not shown, where the plane takes its room
  point: { swing: Hung; shown: boolean; pos: Box; spd: Box; plane: Plane };
  run: { swing: Hung; plane: Plane; count: Point; starts: Point };
  // the two names of the starts stand at the centres given, each with a line from its start to the plane's edge
  pumped: { swing: Hung; plane: Plane; inLabel: Point; outLabel: Point; inLead: Point; outLead: Point };
  furs: { x0: number; x1: number; span: number; hare: Rows; lynx: Rows; nameHare: Point; nameLynx: Point; years: number; bracket: number };
  hares: { plane: Plane; lynx: Box; hare: Box; herd: Point; labels: [Point, Point] };
  next: { centres: [Point, Point]; captions: [Point, Point]; answer: Point };
};

/** the range a plane of the hares and lynxes gives a lynx wave box, so the wave stands level with the plane's own vertical axis */
const lynxLevel = (c: Plane, value: number) => c.cy - c.hf + ((value - HARES.y0) / (HARES.y1 - HARES.y0)) * 2 * c.hf;
const lynxBox = (c: Plane, x0: number, x1: number): Box => ({ x0, x1, y0: lynxLevel(c, LYNX_WAVE.lo), y1: lynxLevel(c, LYNX_WAVE.hi) });

const WIDE_RUN: Plane = { cx: 86, cy: 36, hf: 28 };
const WIDE_HARES: Plane = { cx: 92, cy: 38, hf: 22 };
const WIDE_PUMPED: Plane = { cx: 78, cy: 36, hf: 28 };
const NARROW_POS: Box = { x0: 24, x1: 94, y0: 25, y1: 38 };
const NARROW_SPD: Box = { x0: 24, x1: 94, y0: 10, y1: 23 };
const NARROW_RUN: Plane = { cx: 40, cy: 66, hf: 24 };
const NARROW_HARES: Plane = { cx: 56, cy: 46, hf: 20 };
const NARROW_PUMPED: Plane = { cx: 40, cy: 66, hf: 24 };

const WIDE: Geo = {
  drop: 6,
  side: 3,
  under: null,
  two: { moving: { x: 24, k: 1, dy: 0 }, rest: { x: 106, k: 1, dy: 0 }, label: 37, pos: 26, spd: 15 },
  chain: {
    swing: { x: 36, k: 1.2, dy: 0 },
    pull: { drop: 9, least: 12, most: 118 },
    words: [[108, 38], [108, 24], [108, 10]],
    arrows: [{ x0: 104, y0: 33.5, x1: 104, y1: 28.5 }, { x0: 104, y0: 19.5, x1: 104, y1: 14.5 }],
  },
  graphs: { swing: { x: 40, k: 0.8, dy: 0 }, pos: { x0: 8, x1: 100, y0: 28, y1: 44 }, spd: { x0: 8, x1: 100, y0: 11, y1: 26 }, namePos: [104, 36], nameSpd: [104, 18.5], time: [104, 11.5] },
  point: { swing: { x: 30, k: 0.8, dy: 0 }, shown: true, pos: { x0: 8, x1: 46, y0: 24, y1: 40 }, spd: { x0: 8, x1: 46, y0: 7, y1: 22 }, plane: WIDE_RUN },
  run: { swing: { x: 26, k: 1, dy: 0 }, plane: WIDE_RUN, count: [26, 37], starts: [26, 26] },
  pumped: { swing: { x: 20, k: 0.7, dy: 0 }, plane: WIDE_PUMPED, inLabel: [32, 36], outLabel: [96, 3], inLead: [50, 36], outLead: [102.7, 8] },
  furs: { x0: 22, x1: 112, span: YEARS, hare: { y0: 50, y1: 70 }, lynx: { y0: 16, y1: 34 }, nameHare: [2, 67], nameLynx: [2, 31], years: 118, bracket: 41 },
  hares: { plane: WIDE_HARES, lynx: lynxBox(WIDE_HARES, 20, 62), hare: { x0: 70, x1: 114, y0: 3, y1: 11 }, herd: [20, 70], labels: [[41, 70], [41, 60]] },
  next: { centres: [[MINI_LEFT, MINI_Y], [MINI_RIGHT, MINI_Y]], captions: [[MINI_LEFT, 11], [MINI_RIGHT, 11]], answer: [65, 68] },
};

const NARROW: Geo = {
  drop: 5,
  side: 3,
  under: 7,
  two: { moving: { x: 26, k: 1, dy: 28 }, rest: { x: 74, k: 1, dy: 28 }, label: 63, pos: 43, spd: 23 },
  chain: {
    swing: { x: 26, k: 1.2, dy: 29 },
    pull: { drop: 11, least: 20, most: 80 },
    words: [[3, 26], [47.2, 26], [74.4, 26]],
    arrows: [{ x0: 36.7, y0: 26, x1: 42.7, y1: 26 }, { x0: 63.9, y0: 26, x1: 69.9, y1: 26 }],
  },
  graphs: { swing: { x: 32, k: 1.2, dy: 22 }, pos: NARROW_POS, spd: NARROW_SPD, namePos: [2, 31.5], nameSpd: [2, 16.5], time: [82, 5.5] },
  point: { swing: { x: 32, k: 1.2, dy: 22 }, shown: false, pos: NARROW_POS, spd: NARROW_SPD, plane: NARROW_RUN },
  run: { swing: { x: 40, k: 0.8, dy: -32 }, plane: NARROW_RUN, count: [84, 26], starts: [84, 26] },
  pumped: { swing: { x: 40, k: 0.8, dy: -32 }, plane: NARROW_PUMPED, inLabel: [83, 66], outLabel: [83, 53], inLead: [64, 66], outLead: [64, 53] },
  furs: { x0: 10, x1: 76, span: YEARS, hare: { y0: 20, y1: 40 }, lynx: { y0: 69, y1: 89 }, nameHare: [52, 47], nameLynx: [52, 97], years: 84, bracket: 55 },
  hares: { plane: NARROW_HARES, lynx: lynxBox(NARROW_HARES, 8, 30), hare: { x0: 36, x1: 76, y0: 4, y1: 16 }, herd: [8, 96], labels: [[29, 96], [29, 86]] },
  next: { centres: [[30, 68], [30, 26]], captions: [[74, 68], [72.7, 26]], answer: [50, 94] },
};

const stagePlane = (ext: number) => (p: Point, at: Plane): Point => [at.cx + (p[0] / ext) * at.hf, at.cy + (p[1] / ext) * at.hf];
const onSwingPlane = stagePlane(EXT_SWING);
const onDrivenPlane = stagePlane(EXT_DRIVEN);
const onHuntPlane = (p: Point, at: Plane): Point => [at.cx - at.hf + ((p[0] - HARES.x0) / (HARES.x1 - HARES.x0)) * 2 * at.hf, at.cy - at.hf + ((p[1] - HARES.y0) / (HARES.y1 - HARES.y0)) * 2 * at.hf];
const onDrivenAt = (p: Point, at: Plane) => ({ x: onDrivenPlane(p, at)[0], y: onDrivenPlane(p, at)[1] });
/** a state of a small plane on the stage: the centre of the plane across, the half side, the state at its edge */
const inMini = (cx: number, ext: number) => (p: Point): Point => [cx + (p[0] / ext) * MINI_HALF, MINI_Y + (p[1] / ext) * MINI_HALF];
const at = (p: Plane) => ({ cx: p.cx, cy: p.cy, hf: p.hf });

/** the start of a placed state kept on a grid: 0 for none, else a whole number that names its cell */
export const slotOf = (p: Point): number => {
  const cell = (v: number) => Math.round((v + EXT_SWING) / GRID_STEP);
  return 1 + cell(p[0]) + cell(p[1]) * GRID_COUNT;
};
/** the state a slot names */
export const startOf = (slot: number): Point => [((slot - 1) % GRID_COUNT) * GRID_STEP - EXT_SWING, Math.floor((slot - 1) / GRID_COUNT) * GRID_STEP - EXT_SWING];
/** a pointer on the stage as the slot of a state of the plane, held inside it, or null off the plane; `narrow` says which stage the pointer is on */
export function slotAt(sx: number, sy: number, narrow: boolean): number | null {
  const plane = (narrow ? NARROW : WIDE).run.plane;
  const u = (sx - plane.cx) / plane.hf;
  const w = (sy - plane.cy) / plane.hf;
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

/** the direction on the stage of the rule of each of the three planes at a place given as its offset from the centre of a plane of this half side */
function directionAt(mix: number, ext: number, place: Point, side: number): Point {
  const state: Point = [(place[0] / side) * ext, (place[1] / side) * ext];
  const swing = unit(dampedField(FRICTION)(state, 0) as Point);
  const driven = unit(drivenField(state, 0) as Point);
  const prey: Point = [HARES.x0 + ((place[0] / side + 1) / 2) * (HARES.x1 - HARES.x0), HARES.y0 + ((place[1] / side + 1) / 2) * (HARES.y1 - HARES.y0)];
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
const order = lazyOf(strokeOrder);

/** the hares and lynxes as waves: the time of one round, the range of each count, and when each count is highest in a round */
const huntFacts = lazyOf(() => {
  const period = huntPeriod(HUNT_START);
  const rounds = Array.from({ length: ROUND_SAMPLES }, (_, k) => huntAt(HUNT_START, (period * k) / ROUND_SAMPLES));
  const facts = [0, 1].map((which) => {
    const values = rounds.map((s) => s[which]);
    const [lo, hi] = [Math.min(...values), Math.max(...values)];
    const top = values.indexOf(hi);
    return { range: [lo - MARGIN * (hi - lo), hi + MARGIN * (hi - lo)] as [number, number], peak: (top / ROUND_SAMPLES) * TICK_EVERY };
  });
  return { period, facts };
});
/** the numbers of hares and lynxes at a year of the waves; every ten years is one round */
const huntAtYear = (year: number): Point => huntAt(HUNT_START, ((year / TICK_EVERY) * huntFacts().period) % huntFacts().period);

const clockItem: CustomItem<"tau"> = { kind: "custom", props: ["tau"], draw: () => {} };
const lawItem: CustomItem<"damp" | "sx" | "sy"> = { kind: "custom", props: ["damp", "sx", "sy"], draw: () => {} };
/** how far under the seat the name of the pull stands, and the places across it is held between */
const holdItem: CustomItem<"drop" | "least" | "most"> = { kind: "custom", props: ["drop", "least", "most"], draw: () => {} };

/** a readout with one place; a value that rounds to zero never prints a minus sign */
const mark = (v: number) => {
  const text = v.toFixed(1);
  return text === "-0.0" ? "0.0" : text;
};
const positionOf = (v: number) => L("Position: {{n}}", { n: mark(v) });
const speedOf = (v: number) => L("Speed: {{n}}", { n: mark(v) });
const swingsOf = (v: number) => L("Swings: {{n}}", { n: Math.floor(v) });
const startsOf = (v: number) => L("Starts: {{n}}", { n: Math.floor(v) });

const TRAIL = ["from", "up", "cx", "cy", "hf"] as const;
type Trail = Record<(typeof TRAIL)[number], number>;
type Spiral = Record<"x0" | "y0" | "up" | "cx" | "cy" | "hf", number>;
const spiralOf = (p: Spiral) => traceOf((u: number) => onSwingPlane(dampedAt(FRICTION, [p.x0, p.y0], u), p), 0, p.up, TRACE_STEP);
const startTrail = () => markedTrail(["x0", "y0", "up", "cx", "cy", "hf"] as const, spiralOf, () => SKY, PATH_WEIGHT);

const hareWave = waveOf({ value: (year: number) => huntAtYear(year)[0], range: () => huntFacts().facts[0].range, step: HARE_STEP, name: () => L("Hare furs"), colour: () => ONE, weight: GRAPH_WEIGHT });
const lynxWave = waveOf({ value: (year: number) => huntAtYear(year)[1], range: () => huntFacts().facts[1].range, step: LYNX_STEP, name: () => L("Lynx furs"), colour: () => TWO, weight: GRAPH_WEIGHT });

const items = {
  clock: clockItem,
  gate: clockItem,
  law: lawItem,
  hold: holdItem,

  // the two graphs of the swing against time, the line that runs along them, and the dots on them
  gPos: zeroMarked(graphOf((t: number) => dampedAt(0, PUSHED, t)[0], GRAPH_SPAN, GRAPH_TOP, () => ONE, GRAPH_WEIGHT)),
  gSpd: zeroMarked(graphOf((t: number) => dampedAt(0, PUSHED, t)[1], GRAPH_SPAN, GRAPH_TOP, () => TWO, GRAPH_WEIGHT)),
  lblGP: labelOf(() => MUTED, "left"),
  lblGS: labelOf(() => MUTED, "left"),
  lblTime: labelOf(() => MUTED, "left"),
  cur: segmentOf(() => MUTED, THIN),
  dP: dotOf(() => ONE),
  dS: dotOf(() => TWO),
  m1P: dotOf(() => INK),
  m1S: dotOf(() => INK),
  m2P: dotOf(() => INK),
  m2S: dotOf(() => INK),
  // spots, never shown, that the names of the marked moments stand beside, a little off their dots
  spotFar: dotOf(() => INK),
  spotBottom: dotOf(() => INK),
  lblFar: labelOf(() => INK, "center", { of: "spotFar", sides: ["above", "right above", "left above"] }),
  lblBottom: labelOf(() => INK, "center", { of: "spotBottom", sides: ["below", "right below", "left below"] }),

  // the plane: its two axes, their names, and the rule laid over it
  axX: scaleOf(() => MUTED, 2),
  axY: scaleOf(() => MUTED, 2),
  lblX: labelOf(() => MUTED, "left"),
  lblY: labelOf(() => MUTED, "left"),
  lblPlane: labelOf(() => INK, "right"),
  strokes: planeStrokes({ grid: GRID, order, dirAt: directionAt }),

  // paths on the plane
  circle: markedTrail(TRAIL, (p: Trail) => traceOf((u: number) => onSwingPlane(dampedAt(0, PUSHED, u), p), p.from, p.up, TRACE_STEP), () => ONE, PATH_WEIGHT),
  spiral: markedTrail(["up", "damp", "whole", "cx", "cy", "hf"] as const, (p: Record<"up" | "damp" | "whole" | "cx" | "cy" | "hf", number>) => traceOf((u: number) => onSwingPlane(dampedAt(p.damp, PUSHED, u), p), 0, Math.min(p.up, SPAN), TRACE_STEP), () => ONE, PATH_WEIGHT),
  s0: startTrail(),
  s1: startTrail(),
  s2: startTrail(),
  s3: startTrail(),
  r0: dotOf(() => INK),
  r1: dotOf(() => INK),
  r2: dotOf(() => INK),
  r3: dotOf(() => INK),
  rest: dotOf(() => ONE),
  trIn: markedTrail(TRAIL, (p: Trail) => traceOf((u: number) => onDrivenPlane(drivenAt(INSIDE, u), p), p.from, p.up, TRACE_STEP), () => TWO, PATH_WEIGHT),
  trOut: markedTrail(TRAIL, (p: Trail) => traceOf((u: number) => onDrivenPlane(drivenAt(OUTSIDE, u), p), p.from, p.up, TRACE_STEP), () => SKY, PATH_WEIGHT),
  startIn: dotOf(() => TWO),
  startOut: dotOf(() => SKY),
  lblStartIn: labelOf(() => TWO, "center"),
  lblStartOut: labelOf(() => SKY, "center"),
  leadIn: segmentOf(() => TWO, THIN),
  leadOut: segmentOf(() => SKY, THIN),
  trHunt: markedTrail(TRAIL, (p: Trail) => traceOf((u: number) => onHuntPlane(huntAt(HUNT_START, u % huntFacts().period), p), p.from, p.up, TRACE_STEP), () => INK, PATH_WEIGHT),

  // the points of the states
  pt: dotOf(() => INK),
  ptIn: dotOf(() => INK),
  ptOut: dotOf(() => INK),
  ptHunt: dotOf(() => INK),
  herd: movedOf(herdOf({ x: 0, yFirst: 0, ySecond: -HERD_ROWS, ...HERD, first: () => ONE, second: () => TWO })),
  lblHares: labelOf(() => ONE, "left"),
  lblLynx: labelOf(() => TWO, "left"),

  // the lines from the graphs to the axes of the plane
  gdP1: segmentOf(() => ONE, THIN),
  gdP2: segmentOf(() => ONE, THIN),
  gdS1: segmentOf(() => TWO, THIN),
  gdS2: segmentOf(() => TWO, THIN),

  // the swings, their words and numbers
  swingRest: movedOf(swingItem),
  swing: movedOf(swingItem),
  pull: arrowOf(() => SKY, PULL_WEIGHT),
  lblRest: labelOf(() => INK, "center"),
  lblMoving: labelOf(() => INK, "center"),
  posA: numberOf(() => INK, "center", positionOf),
  spdA: numberOf(() => INK, "center", speedOf),
  posB: numberOf(() => INK, "center", positionOf),
  spdB: numberOf(() => INK, "center", speedOf),
  count: numberOf(() => INK, "center", swingsOf),
  starts: numberOf(() => INK, "center", startsOf),

  // the chain of the second step
  lblPull: labelOf(() => SKY, "center"),
  lblAcc: labelOf(() => INK, "left"),
  lblSpd: labelOf(() => INK, "left"),
  lblPos: labelOf(() => INK, "left"),
  chain1: arrowOf(() => MUTED, THIN),
  chain2: arrowOf(() => MUTED, THIN),

  // the waves of the furs, their years, their names, and the mark of the shift between them; the same waves fold into the plane of the hares step
  furH: hareWave,
  furL: lynxWave,
  hunH: hareWave,
  hunL: lynxWave,
  yearsH: yearsOf,
  yearsL: yearsOf,
  pkH: segmentOf(() => INK, THIN),
  pkL: segmentOf(() => INK, THIN),
  lag: bracketOf,
  dH: dotOf(() => ONE),
  dL: dotOf(() => TWO),
  gh1: segmentOf(() => ONE, THIN),
  gl1: segmentOf(() => TWO, THIN),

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

/** the clock of a step that runs once from its entry: the time it runs to */
const run = (end: number, rate = RATE): Cue<Is> => ({ at: BEGIN, item: "clock", prop: "tau", to: end, over: end / rate });
const appear = (item: keyof Is & string, when: number, over = POINT_OVER): Cue<Is> => ({ at: when, item, prop: "alpha", to: 1, over }) as Cue<Is>;
/** the items that come in once the old ones have gone: they stand in the pose at no opacity and a cue brings them in */
const later = (...names: (keyof Is & string)[]): Cue<Is>[] => names.map((name) => appear(name, LATE));

/** the times the picture runs on: the swing's time goes round on the clock, and a run from the entry of a step is read from the clock item */
const spinTime = (read: Read<Is>) => read.loop(SPIN_SECONDS) * SPIN;
const clickTime = (read: Read<Is>) => read.loop(CLICK_SECONDS) * CLICK_END;
const pumpTime = (read: Read<Is>) => (read.alpha("clock") > HALF ? read.value("clock", "tau") : read.loop(PUMP_SECONDS) * PUMP_END);
const SLOTS = ["r0", "r1", "r2", "r3"] as const;
const huntTime = (read: Read<Is>) => read.loop(HUNT_SECONDS) * WAVES * huntFacts().period;
const timeOf = (read: Read<Is>) => (read.alpha("clock") > HALF ? read.value("clock", "tau") : read.alpha("gate") > HALF ? clickTime(read) : spinTime(read));
const swingState = (read: Read<Is>): Point => dampedAt(read.value("law", "damp"), [read.value("law", "sx"), read.value("law", "sy")], timeOf(read));
/** the state the swing of the picture shows: the self-driven swing's inner start while its dot is shown, else the swing under the law */
const swingNow = (read: Read<Is>): Point => (read.alpha("ptIn") > HALF ? drivenAt(INSIDE, pumpTime(read)) : swingState(read));
const huntState =(read: Read<Is>): Point => huntAt(HUNT_START, huntTime(read) % huntFacts().period);
const planeOf = (read: Read<Is>): Plane => {
  const hf = (read.value("axX", "x1") - read.value("axX", "x0")) / 2;
  return { cx: read.value("axX", "x0") + hf, cy: read.value("axX", "y0") + hf, hf };
};

const graphNow = (read: Read<Is>, item: "gPos" | "gSpd", t: number, value: number): Point =>
  graphPoint({ x0: read.value(item, "x0"), x1: read.value(item, "x1"), y0: read.value(item, "y0"), y1: read.value(item, "y1") }, GRAPH_SPAN, GRAPH_TOP, t, value);
const graphTime = (read: Read<Is>) => Math.min(timeOf(read), GRAPH_SPAN);
const farOf = (read: Read<Is>, item: "gPos" | "gSpd", t: number, which: number): Point => graphNow(read, item, t, dampedAt(0, PUSHED, t)[which]);
/** where a count of the hares or the lynxes stands on its wave at a year */
const onWave = (read: Read<Is>, item: "hunH" | "hunL", year: number, value: number): Point => {
  const [lo, hi] = huntFacts().facts[item === "hunH" ? 0 : 1].range;
  const [x0, x1, y0, y1] = [read.value(item, "x0"), read.value(item, "x1"), read.value(item, "y0"), read.value(item, "y1")];
  return [x0 + (year / read.value(item, "span")) * (x1 - x0), y0 + ((value - lo) / (hi - lo)) * (y1 - y0)];
};
/** where a year stands along the hare wave, whose years are the years of both waves */
const atYear = (read: Read<Is>, year: number) => read.value("furH", "x0") + (year / read.value("furH", "span")) * (read.value("furH", "x1") - read.value("furH", "x0"));
/** the height the top of a wave stands at */
const peakOf = (read: Read<Is>, item: "furH" | "furL") => read.value(item, "y0") + PEAK_AT * (read.value(item, "y1") - read.value(item, "y0"));
const markYear = (which: 0 | 1) => MARK_WAVE * TICK_EVERY + huntFacts().facts[which].peak;
const huntYear = (read: Read<Is>) => (huntTime(read) / huntFacts().period) * TICK_EVERY;

const slotPose = (j: number, plane: Plane) => (v: number) => {
  const [x0, y0] = v > 0 ? startOf(v) : [0, 0];
  const place = v > 0 ? onSwingPlane([x0, y0], plane) : [0, 0];
  const shown = v > 0 ? 1 : 0;
  const trail = { x0, y0, up: SPAN, alpha: shown, ...at(plane) };
  const ring = { x: place[0], y: place[1], size: START_SIZE, alpha: shown };
  return j === 0 ? { s0: trail, r0: ring } : j === 1 ? { s1: trail, r1: ring } : j === 2 ? { s2: trail, r2: ring } : { s3: trail, r3: ring };
};

type Id = "two" | "chain" | "graphs" | "point" | "loop" | "friction" | "pieces" | "click" | "pumped" | "furs" | "hares" | "next";

/** the pose of every step, laid out on a stage */
const posesOf = (g: Geo): Record<Id, Pose<Is>> => {
  const edge = (c: Plane) => ({ left: c.cx - c.hf, right: c.cx + c.hf, bottom: c.cy - c.hf, top: c.cy + c.hf });
  const axes = (grow: number, c: Plane) => ({
    axX: { x0: edge(c).left, y0: edge(c).bottom, x1: edge(c).right, y1: edge(c).bottom, draw: grow },
    axY: { x0: edge(c).left, y0: edge(c).bottom, x1: edge(c).left, y1: edge(c).top, draw: grow },
  });
  // the name of the bottom axis is left-aligned: its start stands the width of the longest name left of the end of the axis, when it stands under it
  const across = (c: Plane, beside: boolean): Point => (g.under === null || beside ? [edge(c).right + g.side, edge(c).bottom] : [edge(c).right - ACROSS_WIDTH, edge(c).bottom - g.under]);
  const names = (alpha: number, c: Plane, over = L("Position"), up = L("Speed"), beside = false) => ({
    lblX: { x: across(c, beside)[0], y: across(c, beside)[1], text: over, alpha },
    lblY: { x: edge(c).left, y: edge(c).top + g.drop, text: up, alpha },
  });
  // the names of the planes of the swing stand right of their axes, on both stages
  const runNames = (alpha: number, c: Plane) => names(alpha, c, L("Position"), L("Speed"), true);
  const strokes = (reveal: number, mix: number, ext: number, c: Plane) => ({ strokes: { reveal, mix, ext, ...at(c) } });
  const plane = (c: Plane) => ({ lblPlane: { x: edge(c).right, y: edge(c).top + g.drop, text: L("Phase plane") } });
  const hung = (s: Hung) => ({ x: s.x, k: s.k, dy: s.dy });
  const swing = (s: Hung, arrow = 1) => ({ swing: { ...hung(s), arrow } });
  const law = (damp: number) => ({ law: { damp, sx: PUSHED[0], sy: PUSHED[1] } });
  const graph = (b: Box, alpha = 1) => ({ ...b, alpha });
  const full = g.graphs;
  const run = g.run;
  const p = run.plane;
  const f = g.furs;
  const h = g.hares;
  const wave = (b: Box, up: number, span: number, values: number, alpha = 1) => ({ ...b, up, span, values, alpha });
  const mini = (centre: Point) => ({ x0: centre[0] - MINI_HALF, y0: centre[1] - MINI_HALF, x1: centre[0] + MINI_HALF, y1: centre[1] + MINI_HALF, alpha: 0 });
  /** a path worked out at the old place of a small plane, moved to the place it stands at */
  const miniAt = (centre: Point, from: Point) => ({ x: centre[0] - from[0], y: centre[1] - from[1], alpha: 0 });
  /** a line from a start on the plane to the edge of the plane, where its name stands */
  const leader = (from: Point, to: Point) => ({ x0: from[0], y0: from[1], x1: to[0], y1: to[1] });

  return {
    two: {
      ...law(0),
      swingRest: { ...hung(g.two.rest), ang: 0, vel: 0, arrow: 0 },
      ...swing(g.two.moving),
      lblRest: { x: g.two.rest.x, y: g.two.label, text: L("At rest"), alpha: 0 },
      lblMoving: { x: g.two.moving.x, y: g.two.label, text: L("Moving"), alpha: 0 },
      posA: { x: g.two.rest.x, y: g.two.pos, value: 0, alpha: 0 },
      spdA: { x: g.two.rest.x, y: g.two.spd, value: 0, alpha: 0 },
      posB: { x: g.two.moving.x, y: g.two.pos, alpha: 0 },
      spdB: { x: g.two.moving.x, y: g.two.spd, alpha: 0 },
    },
    chain: {
      ...law(0),
      ...swing(g.chain.swing),
      pull: {},
      hold: g.chain.pull,
      lblPull: { text: L("Pull of gravity"), alpha: 0 },
      lblAcc: { x: g.chain.words[0][0], y: g.chain.words[0][1], text: L("Acceleration"), alpha: 0 },
      lblSpd: { x: g.chain.words[1][0], y: g.chain.words[1][1], text: L("Speed"), alpha: 0 },
      lblPos: { x: g.chain.words[2][0], y: g.chain.words[2][1], text: L("Position"), alpha: 0 },
      chain1: { ...g.chain.arrows[0], alpha: 0 },
      chain2: { ...g.chain.arrows[1], alpha: 0 },
    },
    graphs: {
      ...law(0),
      ...swing(full.swing),
      gPos: graph(full.pos, 0),
      gSpd: graph(full.spd, 0),
      lblGP: { x: full.namePos[0], y: full.namePos[1], text: L("Position"), alpha: 0 },
      lblGS: { x: full.nameSpd[0], y: full.nameSpd[1], text: L("Speed"), alpha: 0 },
      lblTime: { x: full.time[0], y: full.time[1], text: L("Time"), alpha: 0 },
      cur: { y0: full.spd.y0, y1: full.pos.y1, alpha: 0 },
      dP: { size: CURSOR_SIZE, alpha: 0 },
      dS: { size: CURSOR_SIZE, alpha: 0 },
      m1P: { size: MARK_SIZE, alpha: 0 },
      m1S: { size: MARK_SIZE, alpha: 0 },
      m2P: { size: MARK_SIZE, alpha: 0 },
      m2S: { size: MARK_SIZE, alpha: 0 },
      lblFar: { text: L("Farthest out"), alpha: 0 },
      lblBottom: { text: L("At the bottom"), alpha: 0 },
    },
    point: {
      ...law(0),
      swing: { ...swing(g.point.swing).swing, alpha: g.point.shown ? 1 : 0 },
      gPos: graph(g.point.pos, DIM),
      gSpd: graph(g.point.spd, DIM),
      dP: { size: CURSOR_SIZE },
      dS: { size: CURSOR_SIZE },
      ...axes(0, g.point.plane),
      ...runNames(0, g.point.plane),
      pt: { size: POINT_SIZE, alpha: 0 },
      gdP1: { alpha: 0 },
      gdP2: { alpha: 0 },
      gdS1: { alpha: 0 },
      gdS2: { alpha: 0 },
    },
    loop: {
      ...law(0),
      ...swing(run.swing),
      ...axes(1, p),
      ...runNames(1, p),
      circle: at(p),
      pt: { size: POINT_SIZE },
      count: { x: run.count[0], y: run.count[1], alpha: 0 },
    },
    friction: {
      clock: { tau: 0 },
      ...law(FRICTION),
      ...swing(run.swing),
      ...axes(1, p),
      ...runNames(1, p),
      spiral: at(p),
      pt: { size: POINT_SIZE },
    },
    pieces: {
      clock: { tau: 0 },
      ...law(FRICTION),
      ...swing(run.swing),
      ...axes(1, p),
      ...runNames(1, p),
      ...strokes(0, 0, EXT_SWING, p),
      spiral: { whole: 1, ...at(p) },
      pt: { size: POINT_SIZE },
      lblPlane: { ...plane(p).lblPlane, alpha: 0 },
    },
    click: {
      gate: { tau: 0 },
      ...law(FRICTION),
      ...swing(run.swing),
      ...axes(1, p),
      ...runNames(1, p),
      ...strokes(ALL_IN, 0, EXT_SWING, p),
      spiral: { whole: 1, ...at(p) },
      pt: { size: POINT_SIZE },
      ...plane(p),
      rest: { x: p.cx, y: p.cy, size: REST_SIZE, alpha: 0 },
      starts: { x: run.starts[0], y: run.starts[1] },
    },
    pumped: {
      clock: { tau: 0 },
      ...swing(g.pumped.swing, 0),
      ...axes(1, g.pumped.plane),
      ...runNames(1, g.pumped.plane),
      lblY: { ...runNames(1, g.pumped.plane).lblY, alpha: 0 },
      ...strokes(ALL_IN, 1, EXT_DRIVEN, g.pumped.plane),
      lblPlane: { ...plane(g.pumped.plane).lblPlane, alpha: 0 },
      trIn: at(g.pumped.plane),
      trOut: at(g.pumped.plane),
      ptIn: { size: RUN_SIZE },
      ptOut: { size: RUN_SIZE },
      startIn: { ...onDrivenAt(INSIDE, g.pumped.plane), size: START_SIZE },
      startOut: { ...onDrivenAt(OUTSIDE, g.pumped.plane), size: START_SIZE },
      leadIn: { ...leader(onDrivenPlane(INSIDE, g.pumped.plane), g.pumped.inLead), alpha: 0 },
      leadOut: { ...leader(onDrivenPlane(OUTSIDE, g.pumped.plane), g.pumped.outLead), alpha: 0 },
      lblStartIn: { x: g.pumped.inLabel[0], y: g.pumped.inLabel[1], text: L("Start inside"), alpha: 0 },
      lblStartOut: { x: g.pumped.outLabel[0], y: g.pumped.outLabel[1], text: L("Start outside"), alpha: 0 },
    },
    furs: {
      furH: { ...wave({ x0: f.x0, x1: f.x1, ...f.hare }, 0, f.span, 1, 0), nx: f.nameHare[0], ny: f.nameHare[1] },
      furL: { ...wave({ x0: f.x0, x1: f.x1, ...f.lynx }, 0, f.span, 1, 0), nx: f.nameLynx[0], ny: f.nameLynx[1] },
      yearsH: { x0: f.x0, x1: f.x1, y: f.hare.y0, span: f.span, lx: f.years, alpha: 0 },
      yearsL: { x0: f.x0, x1: f.x1, y: f.lynx.y0, span: f.span, lx: f.years, alpha: 0 },
      pkH: { alpha: 0 },
      pkL: { alpha: 0 },
      lag: { y: f.bracket, alpha: 0 },
    },
    hares: {
      ...axes(0, h.plane),
      ...names(0, h.plane, L("Hares"), L("Lynxes"), true),
      strokes: { ...strokes(ALL_IN, 1, EXT_DRIVEN, h.plane).strokes, alpha: 0 },
      hunH: wave({ ...h.hare }, YEARS, YEARS, 0, 0),
      hunL: wave({ ...h.lynx }, YEARS, YEARS, 0, 0),
      lblHares: { x: h.labels[0][0], y: h.labels[0][1], text: L("Hares"), alpha: 0 },
      lblLynx: { x: h.labels[1][0], y: h.labels[1][1], text: L("Lynxes"), alpha: 0 },
      herd: { dx: h.herd[0], dy: h.herd[1], alpha: 0 },
      trHunt: { ...at(h.plane), alpha: 0 },
      ptHunt: { size: RUN_SIZE, alpha: 0 },
      dH: { size: CURSOR_SIZE, alpha: 0 },
      dL: { size: CURSOR_SIZE, alpha: 0 },
      gh1: { alpha: 0 },
      gl1: { alpha: 0 },
      trIn: at(h.plane),
      trOut: at(h.plane),
      ptIn: { size: RUN_SIZE },
      ptOut: { size: RUN_SIZE },
    },
    next: {
      frameL: mini(g.next.centres[0]),
      frameR: mini(g.next.centres[1]),
      miniSpiral: miniAt(g.next.centres[0], [MINI_LEFT, MINI_Y]),
      miniLoop: miniAt(g.next.centres[1], [MINI_RIGHT, MINI_Y]),
      miniRest: { x: g.next.centres[0][0], y: g.next.centres[0][1], size: REST_SIZE, alpha: 0 },
      lblPoint: { x: g.next.captions[0][0], y: g.next.captions[0][1], text: L("Attractor: a point"), alpha: 0 },
      lblLoop: { x: g.next.captions[1][0], y: g.next.captions[1][1], text: L("Attractor: a loop"), alpha: 0 },
      lblAnswer: { x: g.next.answer[0], y: g.next.answer[1], text: L("Answer: a point or a loop"), alpha: 0 },
    },
  };
};

const wide = posesOf(WIDE);
const tall = posesOf(NARROW);

/** the three words of the chain shine one after another, a few times round; every round has its own levels, so each cue of a word stands apart from the others */
const shine = (): Cue<Is>[] =>
  Array.from({ length: CHAIN_TURNS }, (_, round) =>
    (["lblAcc", "lblSpd", "lblPos"] as const).flatMap((item, k): Cue<Is>[] => {
      const when = LATE + (round * CHAIN_WORDS + k) * CHAIN_ROUND;
      const up: Cue<Is> = { at: when, item, prop: "alpha", to: 1 - round * LEVEL_STEP, over: SHINE_OVER };
      // the last word stays lit, so the settled picture shows where the shine stopped
      const final = round === CHAIN_TURNS - 1 && k === CHAIN_WORDS - 1;
      return final ? [up] : [up, { at: when + CHAIN_ROUND, item, prop: "alpha", to: CHAIN_AFTER + round * LEVEL_STEP, over: SHINE_OVER }];
    }),
  ).flat();

const pointCues: Cue<Is>[] = [
  { at: BEGIN, item: "axX", prop: "draw", to: 1, over: 1 },
  { at: BEGIN, item: "axY", prop: "draw", to: 1, over: 1 },
  appear("lblX", BEGIN + 1),
  appear("lblY", BEGIN + 1),
  appear("gdP2", BEGIN + 1),
  appear("gdS2", BEGIN + 1),
  appear("pt", BEGIN + 1),
];

const step = (id: Id, cues: Cue<Is>[] = [], more: { acts?: string[]; needs?: Lazy<unknown>[]; narrowCues?: Cue<Is>[] } = {}) => ({ id, pose: wide[id], narrow: tall[id], cues, ...more });

export const scene = defineScene({
  items,
  narrow: NARROW_STAGE,
  wide: WIDE_STAGE,
  steps: [
    step("two", later("lblRest", "lblMoving", "posA", "spdA", "posB", "spdB")),
    step("chain", [...later("lblPull", "chain1", "chain2"), ...shine()]),
    step("graphs", later("gPos", "gSpd", "cur", "dP", "dS", "m1P", "m1S", "m2P", "m2S", "lblGP", "lblGS", "lblTime", "lblFar", "lblBottom")),
    // on a phone the graphs stand over the plane, so the lines from the graphs to the axes would cross it: only the lines from the point to the axes are drawn
    step("point", [...pointCues, appear("gdP1", BEGIN + 1), appear("gdS1", BEGIN + 1)], { narrowCues: pointCues }),
    step("loop", later("count")),
    step("friction", [run(ENDS.friction)], { acts: ["friction"] }),
    step("pieces", [run(ENDS.pieces), { at: BEGIN, item: "strokes", prop: "reveal", to: ALL_IN, over: STROKES_OVER }, appear("lblPlane", BEGIN + STROKES_OVER)], { needs: [order] }),
    step("click", [appear("rest", BEGIN + STROKES_OVER)], { acts: ["click", "latest", "s0", "s1", "s2", "s3"], needs: [order] }),
    // the names of the plane at its top come in last, as the furs they follow take up their place
    step("pumped", [run(PUMP_END, FAST_RATE), ...later("lblStartIn", "lblStartOut", "leadIn", "leadOut", "lblY", "lblPlane")], { needs: [order] }),
    step("furs", [
      ...later("furH", "furL", "yearsH", "yearsL"),
      { at: LATE, item: "furH", prop: "up", to: YEARS, over: DRAW_SECONDS },
      { at: LATE, item: "furL", prop: "up", to: YEARS, over: DRAW_SECONDS },
      ...(["pkH", "pkL", "lag"] as const).map((name) => appear(name, LATE + DRAW_SECONDS)),
    ], { needs: [huntFacts] }),
    // the plane and the hares come in after the old picture has gone; the hares and lynxes, when the button asks for them
    step("hares", [
      { at: LATE, item: "axX", prop: "draw", to: 1, over: 1 },
      { at: LATE, item: "axY", prop: "draw", to: 1, over: 1 },
      ...later("strokes", "lblX", "lblY"),
      ...(["lblHares", "lblLynx", "herd", "trHunt", "ptHunt", "dH", "dL", "gh1", "gl1"] as const).map((item): Cue<Is> => ({ at: LATE, item, prop: "alpha", to: (values) => values.hares, over: POINT_OVER })),
      ...(["hunH", "hunL"] as const).map((item): Cue<Is> => ({ at: LATE, item, prop: "alpha", to: (values) => DIM * values.hares, over: POINT_OVER })),
    ], { acts: ["hares"], needs: [order, huntFacts] }),
    step("next", later("frameL", "frameR", "miniSpiral", "miniLoop", "miniRest", "lblPoint", "lblLoop", "lblAnswer")),
  ],
  acts: {
    friction: { start: FRICTION, pose: (damp: number) => ({ law: { damp } }) },
    click: { start: 0, pose: () => ({}) },
    latest: { start: 0, pose: (v: number) => (v > 0 ? { law: { sx: startOf(v)[0], sy: startOf(v)[1] } } : {}) },
    s0: { start: 0, pose: slotPose(0, WIDE.run.plane), narrow: slotPose(0, NARROW.run.plane) },
    s1: { start: 0, pose: slotPose(1, WIDE.run.plane), narrow: slotPose(1, NARROW.run.plane) },
    s2: { start: 0, pose: slotPose(2, WIDE.run.plane), narrow: slotPose(2, NARROW.run.plane) },
    s3: { start: 0, pose: slotPose(3, WIDE.run.plane), narrow: slotPose(3, NARROW.run.plane) },
    hares: {
      start: 1,
      pose: (shown: number) => ({
        strokes: { mix: 1 + shown },
        lblX: { text: shown > 0 ? L("Hares") : L("Position") },
        lblY: { text: shown > 0 ? L("Lynxes") : L("Speed") },
        trIn: { alpha: 1 - shown },
        trOut: { alpha: 1 - shown },
        ptIn: { size: RUN_SIZE, alpha: 1 - shown },
        ptOut: { size: RUN_SIZE, alpha: 1 - shown },
      }),
    },
  },
  links: [
    { item: "pt", prop: "x", of: (read) => onSwingPlane(swingState(read), planeOf(read))[0] },
    { item: "pt", prop: "y", of: (read) => onSwingPlane(swingState(read), planeOf(read))[1] },
    { item: "swing", prop: "ang", of: (read) => ANGLE * swingNow(read)[0] },
    { item: "swing", prop: "vel", of: (read) => swingNow(read)[1] },
    { item: "posB", prop: "value", of: (read) => swingState(read)[0] },
    { item: "spdB", prop: "value", of: (read) => swingState(read)[1] },
    { item: "count", prop: "value", of: (read) => read.loop(COUNT_SECONDS) * COUNT_TURNS },
    { item: "starts", prop: "value", of: (read) => 1 + SLOTS.filter((slot) => read.alpha(slot) > HALF).length },
    { item: "circle", prop: "up", of: (read) => timeOf(read) },
    { item: "circle", prop: "from", of: (read) => Math.max(0, timeOf(read) - TURN) },
    { item: "spiral", prop: "damp", of: (read) => read.value("law", "damp") },
    { item: "spiral", prop: "up", of: (read) => lerp(timeOf(read), SPAN, read.value("spiral", "whole")) },
    { item: "pull", prop: "x0", of: (read) => seatOfSwing(read)[0] },
    { item: "pull", prop: "y0", of: (read) => seatOfSwing(read)[1] },
    { item: "pull", prop: "x1", of: (read) => seatOfSwing(read)[0] + pullOf(read)[0] },
    { item: "pull", prop: "y1", of: (read) => seatOfSwing(read)[1] + pullOf(read)[1] },

    { item: "cur", prop: "x0", of: (read) => graphNow(read, "gPos", graphTime(read), 0)[0] },
    { item: "cur", prop: "x1", of: (read) => graphNow(read, "gPos", graphTime(read), 0)[0] },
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
    { item: "spotFar", prop: "x", of: (read) => read.value("m1P", "x") },
    { item: "spotFar", prop: "y", of: (read) => read.value("m1P", "y") + NAME_GAP },
    { item: "spotBottom", prop: "x", of: (read) => read.value("m2S", "x") },
    { item: "spotBottom", prop: "y", of: (read) => read.value("m2S", "y") - NAME_GAP },

    // from each graph to its axis of the plane, and from the axis to the point
    { item: "gdP1", prop: "x0", of: (read) => read.value("dP", "x") },
    { item: "gdP1", prop: "y0", of: (read) => read.value("dP", "y") },
    { item: "gdP1", prop: "x1", of: (read) => read.value("pt", "x") },
    { item: "gdP1", prop: "y1", of: (read) => read.value("axX", "y0") },
    { item: "gdP2", prop: "x0", of: (read) => read.value("pt", "x") },
    { item: "gdP2", prop: "y0", of: (read) => read.value("axX", "y0") },
    { item: "gdP2", prop: "x1", of: (read) => read.value("pt", "x") },
    { item: "gdP2", prop: "y1", of: (read) => read.value("pt", "y") },
    { item: "gdS1", prop: "x0", of: (read) => read.value("dS", "x") },
    { item: "gdS1", prop: "y0", of: (read) => read.value("dS", "y") },
    { item: "gdS1", prop: "x1", of: (read) => read.value("axX", "x0") },
    { item: "gdS1", prop: "y1", of: (read) => read.value("pt", "y") },
    { item: "gdS2", prop: "x0", of: (read) => read.value("axX", "x0") },
    { item: "gdS2", prop: "y0", of: (read) => read.value("pt", "y") },
    { item: "gdS2", prop: "x1", of: (read) => read.value("pt", "x") },
    { item: "gdS2", prop: "y1", of: (read) => read.value("pt", "y") },

    { item: "trIn", prop: "up", of: (read) => pumpTime(read) },
    { item: "trOut", prop: "up", of: (read) => pumpTime(read) },
    { item: "ptIn", prop: "x", of: (read) => onDrivenPlane(drivenAt(INSIDE, pumpTime(read)), planeOf(read))[0] },
    { item: "ptIn", prop: "y", of: (read) => onDrivenPlane(drivenAt(INSIDE, pumpTime(read)), planeOf(read))[1] },
    { item: "ptOut", prop: "x", of: (read) => onDrivenPlane(drivenAt(OUTSIDE, pumpTime(read)), planeOf(read))[0] },
    { item: "ptOut", prop: "y", of: (read) => onDrivenPlane(drivenAt(OUTSIDE, pumpTime(read)), planeOf(read))[1] },

    // the hares and lynxes: the point on the plane, the rows, and the dots on the two waves with the lines from them to the axes
    { item: "trHunt", prop: "up", of: (read) => huntTime(read) },
    { item: "trHunt", prop: "from", of: (read) => Math.max(0, huntTime(read) - huntFacts().period) },
    { item: "ptHunt", prop: "x", of: (read) => onHuntPlane(huntState(read), planeOf(read))[0] },
    { item: "ptHunt", prop: "y", of: (read) => onHuntPlane(huntState(read), planeOf(read))[1] },
    { item: "herd", prop: "first", of: (read) => huntState(read)[0] },
    { item: "herd", prop: "second", of: (read) => huntState(read)[1] },
    { item: "dH", prop: "x", of: (read) => onWave(read, "hunH", huntYear(read), huntState(read)[0])[0] },
    { item: "dH", prop: "y", of: (read) => onWave(read, "hunH", huntYear(read), huntState(read)[0])[1] },
    { item: "dL", prop: "x", of: (read) => onWave(read, "hunL", huntYear(read), huntState(read)[1])[0] },
    { item: "dL", prop: "y", of: (read) => onWave(read, "hunL", huntYear(read), huntState(read)[1])[1] },
    { item: "gh1", prop: "x0", of: (read) => read.value("dH", "x") },
    { item: "gh1", prop: "y0", of: (read) => read.value("dH", "y") },
    { item: "gh1", prop: "x1", of: (read) => read.value("ptHunt", "x") },
    { item: "gh1", prop: "y1", of: (read) => read.value("axX", "y0") },
    { item: "gl1", prop: "x0", of: (read) => read.value("dL", "x") },
    { item: "gl1", prop: "y0", of: (read) => read.value("dL", "y") },
    { item: "gl1", prop: "x1", of: (read) => read.value("axX", "x0") },
    { item: "gl1", prop: "y1", of: (read) => read.value("ptHunt", "y") },

    // the shift between the two waves of the furs: a line from the top of each wave to the bracket between them
    { item: "pkH", prop: "x0", of: (read) => atYear(read, markYear(0)) },
    { item: "pkH", prop: "x1", of: (read) => atYear(read, markYear(0)) },
    { item: "pkH", prop: "y0", of: (read) => read.value("lag", "y") },
    { item: "pkH", prop: "y1", of: (read) => peakOf(read, "furH") },
    { item: "pkL", prop: "x0", of: (read) => atYear(read, markYear(1)) },
    { item: "pkL", prop: "x1", of: (read) => atYear(read, markYear(1)) },
    { item: "pkL", prop: "y0", of: (read) => peakOf(read, "furL") },
    { item: "pkL", prop: "y1", of: (read) => read.value("lag", "y") },
    { item: "lag", prop: "x0", of: (read) => read.value("pkH", "x0") },
    { item: "lag", prop: "x1", of: (read) => read.value("pkL", "x0") },

    // the name of the pull stands under the seat, held inside the stage
    { item: "lblPull", prop: "x", of: (read) => Math.min(Math.max(seatOfSwing(read)[0], read.value("hold", "least")), read.value("hold", "most")) },
    { item: "lblPull", prop: "y", of: (read) => seatOfSwing(read)[1] - read.value("hold", "drop") },
  ],
});

/** the seat of the swing in the picture */
function seatOfSwing(read: Read<Is>): Point {
  const seat = swingAt({ x: read.value("swing", "x"), k: read.value("swing", "k"), ang: read.value("swing", "ang"), vel: read.value("swing", "vel"), arrow: 0 }).seat;
  return [seat[0], seat[1] + read.value("swing", "dy")];
}
/** the pull of the rope on the seat, back towards the lowest place: along the way the seat moves, against the position */
function pullOf(read: Read<Is>): Point {
  const ang = read.value("swing", "ang");
  const len = (-PULL_K * ang * read.value("swing", "k")) / ANGLE;
  return [Math.cos(ang) * len, Math.sin(ang) * len];
}
