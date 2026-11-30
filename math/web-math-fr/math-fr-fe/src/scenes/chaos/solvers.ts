import type { Pen } from "@/components/Plot";
import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { approach, num } from "@/lib/storyline";
import { fit, half, over, placeOf, plate, plateBox, roomOf, spaceOf, spotsAround, under } from "@/scenes/chaos/field";
import type { Box, Mark, Side, Spot } from "@/scenes/chaos/field";
import { clamp01, lerp, ramp, sBox, sDot, sFrame, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/chaos/solvers";
import { oscillator, step as advance } from "@/systems/flow";
import type { Method } from "@/systems/flow";

type Point = [number, number];
/** a camera on the plane of position and speed: the state (x, y) stands at the stage point (ox, oy), s stage units to one unit; n is how far the picture has moved into its corner */
type View = { x: number; y: number; s: number; ox: number; oy: number; n: number };
type Row = { steps: number; error: number; dt: number; energy: number; trail: Point[] };
type Glide = { aim: number; from: number; at: number };
/** a label waiting to be placed: its text, the spots it may take in order, and its opacity */
type Tag = { text: string; spots: Spot[]; alpha: number };
/** the marks drawn this frame, which every label keeps clear of, and the labels drawn over them at the end */
type Ink = { hard: Mark[]; soft: Mark[]; tags: Tag[] };

export type Values = { halve: number; aim: number };
/** the accuracies the reader can ask for on the cost step: the largest error allowed after one turn */
export const AIMS = [0.1, 0.01, 0.001, 0.0001];
export const DEFAULTS: Values = { halve: 0, aim: 0.001 };
export type Data = { values: Values };

export const TURN = 2 * Math.PI;
export const METHODS: Method[] = ["euler", "midpoint", "rk4"];
// the steps a turn of the three paths on the circle, as the page's experiment starts
const COARSE = 16;
/** the halving the story shows first, in steps a turn, and how many more the button may add */
export const FIRST = 256;
export const HALVINGS = 3;
// the step lengths on the order chart: FIRST and each halving after it
const LEVELS = HALVINGS + 2;
// the halving that the bars of the halve step end on, as a place on the order chart
const SHOWN = 1;
// errors at or below this are at the rounding limit of the computer, so a slope leaves them out
const ROUNDING = 1e-13;

const PANEL: Box = { x0: 33, y0: 2, x1: 98, y1: 73 };
// the corner the circle moves into, clear of the name of the error axis right of it
const NEST: Box = { x0: 2, y0: 46, x1: 22, y1: 73 };
const NEST_PAD = 1;
// the share of the way into its corner the picture has gone when the axes beside the corner start to come in
const SETTLED = 0.95;
const WIDE_PAD = 2;
const OPEN: View = { x: 0, y: 0, s: 20, ox: 58, oy: 37, n: 0 };
const ZOOM_TALL = 46;
const ZOOM_X = 52;
const ZOOM_Y = 37;
const AXIS_OVER = 1.15;
// the labels of the close step are gone before a zoom out has shrunk their marks together, and the moving point is gone before a zoom in ends, so no label moves while seen
const LABEL_Z = 0.8;
// the axes of the opening picture show only once a zoom out has come this close to it, where they reach no farther left than the box, clear of the spring
const AXES_Z = 0.05;

const WALL_X = 3;
const WALL_H = 6;
const SPRING_Y = 37;
const REST_X = 20;
const SWING = 6;
const WEIGHT_W = 6;
const WEIGHT_H = 5;
const COILS = 5;
const COIL_H = 1.6;
const LEAD = 1.2;
const FLOOR_X = 30;
// the spring in the corner: its size there and the height of its middle, under the circle
const SPRING_NEST = 0.7;
const NEST_SPRING_Y = 38;

const SIZE = 2.2;
const THIN = 1;
const CIRCLE_WEIGHT = 1.5;
const PATH_WEIGHT = 2;
const STEP_WEIGHT = 2.5;
const DOT = 3;
const POINT = 5;
const RING = 2;
const RING_PX = 2;
// how much smaller the start ring gets in the corner
const NEST_RING = 0.5;
const ARROW = 7;
// how far inside the arc its direction arrows stand, in stage units and at least in pixels
const BESIDE = 4;
const BESIDE_PX = 12;
const HEAD = 1.6;
const HEAD_ANGLE = 0.5;
const DASH = [6, 5];
const CIRCLE_N = 200;
const ARC_N = 24;
// the share of the rest of Euler's path that stays while one step is looked at closely
const REST_DIM = 0.15;
// the places along the dashed line of Euler's error where its label may stand, the middle first
const ALONG = [0.5, 0.6, 0.4, 0.7, 0.3, 0.8, 0.2];
const ACROSS: Side[] = ["below", "above"];
const ASLANT: Side[] = ["right below", "left below", "right above", "left above"];
const RIGHT_FIRST: Side[] = ["right", "right above", "right below", "above", "below", "left", "left above", "left below"];
const LEFT_FIRST: Side[] = ["left", "left above", "left below", "above", "below", "right", "right above", "right below"];
const ON_TOP: Side[] = ["above", "right above", "left above", "right", "left"];

// the box of the bars and of the order chart; its height makes a halving of an error on the axis of powers of ten a visible drop on a phone
const AREA: Box = { x0: 36, y0: 14, x1: 97, y1: 68 };
const CHART_X1 = 76;
const FULL = 0.85;
const BAR_SHARE = 0.42;
const LINE_GAP = 0.4;
// the error axis of the bars and of the order chart, in powers of ten: wide enough for every error the halvings reach
const LOG_E: [number, number] = [-13, -1];
const LOG_H: [number, number] = [-2.9, -1.55];
const MARKS_E = [-3, -6, -9, -12];
const MARKS_H = [0.002, 0.005, 0.01, 0.02];
const SIDE_GAP = 2;
const LEAST_PX = 1;

// the clock of each step's order, in seconds from its entry
const GROW_TO = 0.6;
const ORBIT_FROM = 0.6;
const PERIOD = 3;
const EULER: [number, number] = [0.2, 1.4];
const EULER_LABEL: [number, number] = [1.3, 1.6];
const WHY_ARC: [number, number] = [0.3, 0.8];
const WHY_ARROWS: [[number, number], [number, number]] = [[0.6, 0.9], [0.85, 1.15]];
const WHY_GAP: [number, number] = [1.05, 1.4];
const MID_GHOST: [number, number] = [0.05, 0.35];
const MID_READ: [number, number] = [0.35, 0.5];
const MID_STEP: [number, number] = [0.5, 0.8];
const MID_OUT = 0.85;
const MID_PATH: [number, number] = [0.95, 1.5];
const FOUR_PROBES = [0.25, 0.45, 0.65, 0.85];
const PROBE_T = 0.15;
const FOUR_STEP: [number, number] = [1.0, 1.2];
const FOUR_OUT = 1.2;
const FOUR_PATH: [number, number] = [1.25, 1.6];
const LEAVE = 0.3;
const BAR_GROW: [number, number] = [0.1, 0.45];
const BAR_SHRINK: [number, number] = [0.6, 1.05];
const BAR_LABEL: [number, number] = [1.0, 1.3];
const ORDER_DOTS: [number, number] = [0, 0.5];
// the names under the bars are gone before the numbers of the step axis come in at the same place
const ORDER_NAMES: [number, number] = [0, 0.25];
const ORDER_AXES: [number, number] = [0.3, 0.6];
const ORDER_LINES: [number, number] = [0.5, 1.2];
const ORDER_LABELS: [number, number] = [1.1, 1.4];
// the axes of the order chart are gone before the names of the cost bars come in under the same line
const COST_GATHER: [number, number] = [0, 0.4];
const SLOPES_GONE = 0.4;
const COST_BARS: [number, number] = [0.4, 1.0];
const COST_LABELS: [number, number] = [0.9, 1.2];
// the gathered lines fade while the bars grow, and the name of the bars' scale comes in above only once they are gone
const COST_FADE: [number, number] = [0.4, 0.7];
const COST_TITLE: [number, number] = [0.7, 1.0];
// on the last step the bars fade where they stand, and only then the picture leaves its corner and widens over their place
const NEXT_WAIT = 0.3;
const GLIDE = 0.6;
const CAM_RATE = 8;
const MAX_DT = 0.1;

const rule = oscillator(0, 1);
const SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => String(n).split("").map((d) => (d === "-" ? "⁻" : SUPER[Number(d)])).join("");

/**
 * the error after a whole number of turns, so the end time lands exactly on the
 * exact answer. an end time a fraction of a step past the period contributes an
 * error of its own that swamps the method's, which is a real trap.
 */
export function errorAfter(how: Method, steps: number, turns: number) {
  const f = oscillator(0, 1);
  const dt = (TURN * turns) / steps;
  let x = [1, 0];
  const trail: [number, number][] = [[1, 0]];
  for (let i = 0; i < steps; i++) {
    x = advance(f, x, i * dt, dt, how);
    trail.push([x[0], x[1]]);
  }
  return { error: Math.hypot(x[0] - 1, x[1]), dt, energy: 0.5 * (x[0] ** 2 + x[1] ** 2), trail };
}

/** the slope of log error against log step length, by least squares, over the errors above the rounding limit */
export function slopeOf(rows: { dt: number; error: number }[]): number {
  const usable = rows.filter((r) => r.error > ROUNDING);
  if (usable.length < 2) return NaN;
  const xs = usable.map((r) => Math.log(r.dt));
  const ys = usable.map((r) => Math.log(r.error));
  const k = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / k;
  const my = ys.reduce((a, b) => a + b, 0) / k;
  let top = 0;
  let bot = 0;
  for (let i = 0; i < k; i++) {
    top += (xs[i] - mx) * (ys[i] - my);
    bot += (xs[i] - mx) ** 2;
  }
  return bot ? top / bot : NaN;
}

const rows = new Map<string, Row>();
/** one turn of a method with this many steps, worked out once */
function rowOf(how: Method, steps: number): Row {
  const key = `${how} ${steps}`;
  const known = rows.get(key);
  if (known) return known;
  const row = { steps, ...errorAfter(how, steps, 1) };
  rows.set(key, row);
  return row;
}

/** how many times a method reads the rule in one step, counted on the page's own stepper */
export function readsOf(how: Method): number {
  let n = 0;
  advance((x, t) => { n += 1; return rule(x, t); }, [1, 0], 0, 1, how);
  return n;
}

const fewestKnown = new Map<string, number>();
/** the fewest steps a turn with which a method ends within an error of its start: doubling, then halving the gap */
export function fewest(how: Method, aim: number): number {
  const key = `${how} ${aim}`;
  const known = fewestKnown.get(key);
  if (known !== undefined) return known;
  const ok = (n: number) => errorAfter(how, n, 1).error <= aim;
  let hi = 1;
  while (!ok(hi)) hi *= 2;
  let lo = Math.max(1, hi / 2);
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (ok(mid)) hi = mid;
    else lo = mid;
  }
  fewestKnown.set(key, hi);
  return hi;
}

/** how many times the error of each method falls when the step is halved after this many halvings */
export function factorOf(how: Method, k: number): number {
  return rowOf(how, FIRST * 2 ** k).error / rowOf(how, FIRST * 2 ** (k + 1)).error;
}

const chart = (how: Method) => Array.from({ length: LEVELS }, (_, i) => rowOf(how, FIRST * 2 ** i));
/** the slope of each method's line on the order chart */
export function slopeAt(how: Method): number {
  return slopeOf(chart(how));
}

export function build(values: Values): Data {
  return { values };
}

export function applyAct(set: Set, values: Values, act: Act | null): Set {
  if (act === "halve") return { ...set, halve: values.halve };
  if (act === "aim") return { ...set, aim: values.aim };
  return set;
}

export function onStep(): Values {
  return DEFAULTS;
}

export function topLine(top: Top, _data: Data, set: Set): string {
  switch (top) {
    case "euler":
      return L("Steps a turn: {{n}}", { n: COARSE });
    case "four":
      return L("Places read in one step: {{n}}", { n: readsOf("rk4") });
    case "halve": {
      const n = FIRST * 2 ** set.halve;
      const [e, m, r] = METHODS.map((how) => factorOf(how, set.halve).toFixed(1));
      return L("{{a}} → {{b}} steps: ÷{{e}} ÷{{m}} ÷{{r}}", { a: n, b: 2 * n, e, m, r });
    }
    case "order":
      return METHODS.map((how) => Math.round(slopeAt(how))).map((p) => `2${sup(p)} = ${2 ** p}`).join(". ");
    case "cost":
      return L("Error at most {{e}}", { e: String(set.aim) });
  }
}

// the step on show at the last frame, the clock time it came on show, and the step before it
const entry = { step: -1, at: 0, from: -1 };

/** the seconds since the step came on show, so its order plays on every entry, Back included; a still picture shows it whole */
function ageOf(step: number, t: number, playing?: boolean): number {
  if (step !== entry.step || t < entry.at) {
    entry.from = entry.step;
    entry.step = step;
    entry.at = t;
  }
  return playing === false ? Infinity : t - entry.at;
}

/** a part of one step's picture fading out on the entry right after it, and absent on any other entry */
const leaving = (shownOn: number, age: number) => (entry.from === shownOn ? 1 - ramp(age, 0, LEAVE) : 0);

// the count of presses of the halving button, and the clock time of the last change
const pressed = { n: 0, at: -Infinity };

function pressAge(n: number, t: number, playing?: boolean): number {
  if (playing === false) {
    pressed.n = n;
    return Infinity;
  }
  if (n !== pressed.n || t < pressed.at) {
    pressed.n = n;
    pressed.at = t;
  }
  return t - pressed.at;
}

// the accuracy as last aimed at, where it glided from, and when
const held: Glide = { aim: DEFAULTS.aim, from: DEFAULTS.aim, at: -Infinity };

/** the share of the way from the old accuracy to the new one, and both */
function aimOf(aim: number, t: number, playing?: boolean): { from: number; to: number; s: number } {
  if (playing === false || t < held.at) {
    Object.assign(held, { aim, from: aim, at: -Infinity });
    return { from: aim, to: aim, s: 1 };
  }
  if (aim !== held.aim) {
    held.from = held.aim;
    held.aim = aim;
    held.at = t;
  }
  return { from: held.from, to: held.aim, s: ramp(t - held.at, 0, GLIDE) };
}

/** a view that holds a set of states inside a box, centred */
function viewOver(box: Box, pts: Point[], pad: number, n: number): View {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min((box.x1 - box.x0 - 2 * pad) / (x1 - x0), (box.y1 - box.y0 - 2 * pad) / (y1 - y0));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s, ox: (box.x0 + box.x1) / 2, oy: (box.y0 + box.y1) / 2, n };
}

const CIRCLE: Point[] = Array.from({ length: CIRCLE_N + 1 }, (_, i) => [Math.cos((i / CIRCLE_N) * TURN), Math.sin((i / CIRCLE_N) * TURN)]);
const SPIRAL = (): Point[] => rowOf("euler", COARSE).trail;
const WIDE = (): View => viewOver(PANEL, [...SPIRAL(), ...CIRCLE], WIDE_PAD, 0);
const NESTED = (): View => viewOver(NEST, [...SPIRAL(), ...CIRCLE], NEST_PAD, 1);
const H = TURN / COARSE;
const P0: Point = [1, 0];
const ZOOM: View = { x: (Math.cos(H) + 1) / 2, y: -H / 2, s: ZOOM_TALL / H, ox: ZOOM_X, oy: ZOOM_Y, n: 0 };

function mixView(a: View, b: View, k: number): View {
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), k)), ox: lerp(a.ox, b.ox, k), oy: lerp(a.oy, b.oy, k), n: lerp(a.n, b.n, k) };
}

/** where the camera aims on each step at this moment of its order */
function viewOf(step: number, age: number): View {
  if (step === 0) return OPEN;
  if (step === 1) return mixView(OPEN, WIDE(), ramp(age, EULER[0], EULER[1]));
  if (step === 2) return ZOOM;
  if (step === 3) return age < MID_OUT ? ZOOM : WIDE();
  if (step === 4) return age < FOUR_OUT ? ZOOM : WIDE();
  if (step <= 7) return NESTED();
  return age < NEXT_WAIT ? NESTED() : WIDE();
}

// the camera as last drawn, and the clock time of that frame
const cam = { view: OPEN, t: 0 };

/** the camera eased towards its aim, frame by frame; a still picture or a fresh start puts it there at once */
function cameraOf(target: View, t: number, playing?: boolean): View {
  if (playing === false || t < cam.t) {
    cam.view = target;
    cam.t = t;
    return target;
  }
  const dt = Math.min(MAX_DT, t - cam.t);
  const v = cam.view;
  const go = (a: number, b: number) => approach(a, b, dt, CAM_RATE);
  cam.view = { x: go(v.x, target.x), y: go(v.y, target.y), s: Math.exp(go(Math.log(v.s), Math.log(target.s))), ox: go(v.ox, target.ox), oy: go(v.oy, target.oy), n: go(v.n, target.n) };
  cam.t = t;
  return cam.view;
}

const onStage = (v: View, p: Point): Point => [v.ox + (p[0] - v.x) * v.s, v.oy + (p[1] - v.y) * v.s];
const addPoint = (a: Point, b: Point, k: number): Point => [a[0] + k * b[0], a[1] + k * b[1]];
const lerpPoint = (a: Point, b: Point, k: number): Point => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const slope = (p: Point): Point => {
  const [a, b] = rule(p, 0);
  return [a, b];
};
const unit = (p: Point): Point => {
  const r = Math.hypot(p[0], p[1]) || 1;
  return [p[0] / r, p[1] / r];
};
/** a dot of a radius in pixels, and a line of a weight in pixels, as marks a label keeps clear of */
const dotMark = (st: Stage, p: Point, px: number): Mark => ({ pts: [p], r: px / st.unit });
const lineMark = (st: Stage, pts: Point[], weight: number): Mark => ({ pts, r: half(st, weight) });

/** a path drawn up to a fraction of its points, the last segment growing out of the one before */
function upTo(pts: Point[], share: number): Point[] {
  const end = clamp01(share) * (pts.length - 1);
  const i = Math.floor(end);
  const out = pts.slice(0, i + 1);
  if (i < pts.length - 1 && end > i) out.push([lerp(pts[i][0], pts[i + 1][0], end - i), lerp(pts[i][1], pts[i + 1][1], end - i)]);
  return out;
}

/** the share of a path, from its start, that stays inside a box drawn a margin in from its sides */
function insideOf(pts: Point[], box: Box, margin: number): number {
  const [x0, x1, y0, y1] = [box.x0 + margin, box.x1 - margin, box.y0 + margin, box.y1 - margin];
  const out = (p: Point) => p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1;
  if (pts.length < 2 || out(pts[0])) return 0;
  const i = pts.findIndex(out);
  if (i < 0) return 1;
  const [a, b] = [pts[i - 1], pts[i]];
  const cut = (from: number, to: number, edge: number) => (to === from ? 1 : (edge - from) / (to - from));
  const k = Math.min(...[[a[0], b[0], x0], [a[0], b[0], x1], [a[1], b[1], y0], [a[1], b[1], y1]].map(([p, q, e]) => cut(p, q, e)).filter((u) => u >= 0 && u <= 1), 1);
  return (i - 1 + k) / (pts.length - 1);
}

/** the shaft and the two strokes of the head of a straight arrow on the stage from a point along a direction */
function arrowOf(from: Point, dir: Point, len: number): Point[][] {
  const d = unit(dir);
  const tip: Point = [from[0] + d[0] * len, from[1] + d[1] * len];
  const angle = Math.atan2(d[1], d[0]);
  const heads = [-1, 1].map((side): Point[] => {
    const a = angle + Math.PI + side * HEAD_ANGLE;
    return [tip, [tip[0] + Math.cos(a) * HEAD, tip[1] + Math.sin(a) * HEAD]];
  });
  return [[from, tip], ...heads];
}

function drawArrow(pen: Pen, st: Stage, from: Point, dir: Point, len: number, colour: string) {
  if (len <= 0) return;
  for (const part of arrowOf(from, dir, len)) sLine(pen, st, part, colour, PATH_WEIGHT);
}

/** an arrow at its full length as marks */
const arrowMarks = (st: Stage, from: Point, dir: Point): Mark[] => arrowOf(from, dir, ARROW).map((part) => lineMark(st, part, PATH_WEIGHT));

/**
 * the wall, the spring and the weight; the weight stands at a position from -1 to 1. as the picture
 * moves into its corner (n from 0 to 1) the whole spring shrinks towards the wall and moves under the circle
 */
const springAt = (n: number) => {
  const k = lerp(1, SPRING_NEST, n);
  const mid = lerp(SPRING_Y, NEST_SPRING_Y, n);
  return (x: number, y: number): Point => [WALL_X + (x - WALL_X) * k, mid + (y - SPRING_Y) * k];
};

/** the box the wall, the spring and the weight stand in at their widest swing */
function springBox(n: number): Box {
  const at = springAt(n);
  const [x0, y0] = at(WALL_X, SPRING_Y - WALL_H);
  const [x1, y1] = at(Math.max(FLOOR_X, REST_X + SWING + WEIGHT_W / 2), SPRING_Y + WALL_H);
  return { x0, y0, x1, y1 };
}

function drawSpring(pen: Pen, st: Stage, pos: number, grow: number, alpha: number, n: number, ink: Ink) {
  const at = springAt(n);
  if (alpha > 0.01) ink.hard.push({ box: springBox(n) });
  withAlpha(pen, alpha, () => {
    const left = REST_X + pos * SWING * grow - WEIGHT_W / 2;
    sLine(pen, st, [at(WALL_X, SPRING_Y - WALL_H), at(WALL_X, SPRING_Y + WALL_H)], MUTED, CIRCLE_WEIGHT);
    sLine(pen, st, [at(WALL_X, SPRING_Y - WEIGHT_H / 2), at(FLOOR_X, SPRING_Y - WEIGHT_H / 2)], MUTED, THIN);
    const coil: Point[] = [at(WALL_X, SPRING_Y)];
    const from = WALL_X + LEAD;
    const to = left - LEAD;
    for (let i = 1; i < COILS * 2; i += 1) coil.push(at(lerp(from, to, i / (COILS * 2)), SPRING_Y + (i % 2 === 1 ? COIL_H : -COIL_H)));
    coil.push(at(to, SPRING_Y), at(left, SPRING_Y));
    sLine(pen, st, coil, INK, THIN);
    const [bx0, by0] = at(left, SPRING_Y - WEIGHT_H / 2);
    const [bx1, by1] = at(left + WEIGHT_W, SPRING_Y + WEIGHT_H / 2);
    sBox(pen, st, bx0, by0, bx1, by1, GROUND);
    sFrame(pen, st, bx0, by0, bx1, by1, INK, CIRCLE_WEIGHT);
  });
}

/** the state of the weight at an angle of its swing: position across, speed up */
const stateAt = (angle: number): Point => [Math.cos(angle), -Math.sin(angle)];
const angleOf = (age: number) => (Number.isFinite(age) ? (TURN * Math.max(0, age - ORBIT_FROM)) / PERIOD : 0);

/** the radius on the stage of the ring that marks the start, never under the point it rings */
const ringOf = (st: Stage, v: View) => fit(st, RING * (1 - v.n * NEST_RING), POINT + RING_PX);

/** the two axes of the state plane and their names, which stand outside the circle and clear of the start ring */
function drawAxes(pen: Pen, st: Stage, v: View, alpha: number, ink: Ink) {
  if (alpha < 0.01) return;
  const sp = spaceOf(st);
  const name = L("Position");
  const room = roomOf(pen, st, name, SIZE);
  const [ox, oy] = onStage(v, [0, 0]);
  const right = ox + Math.max(AXIS_OVER * v.s, v.s + ringOf(st, v) + sp.gap + room.w);
  const top = oy + AXIS_OVER * v.s;
  const across: Spot = { x: right, y: under(oy, room.h, sp), align: "right" };
  const up: Spot = { x: ox, y: over(top, room.h, sp), align: "center" };
  ink.soft.push({ box: plateBox(pen, st, name, across) }, { box: plateBox(pen, st, L("Speed"), up) });
  withAlpha(pen, alpha, () => {
    sLine(pen, st, [[ox - AXIS_OVER * v.s, oy], [right, oy]], MUTED, THIN);
    sLine(pen, st, [[ox, oy - AXIS_OVER * v.s], [ox, top]], MUTED, THIN);
    sText(pen, st, name, across.x, across.y, MUTED, "right", SIZE);
    sText(pen, st, L("Speed"), up.x, up.y, MUTED, "center", SIZE);
  });
}

type Shown = { euler: number; mid: number; four: number };

/**
 * the circle, the three paths and the start, inside the box the camera stands over. the path that
 * grows on this step grows no farther than the box holds it, so it keeps pace with the camera and is never cut;
 * back on the opening step Euler's path draws back the same way as the camera closes in
 */
function drawPlane(pen: Pen, st: Stage, v: View, z: number, grow: Shown, growing: keyof Shown | null, fade: Fade, circle: number, ink: Ink) {
  const box: Box = {
    x0: lerp(PANEL.x0, NEST.x0, v.n),
    y0: lerp(PANEL.y0, NEST.y0, v.n),
    x1: lerp(PANEL.x1, NEST.x1, v.n),
    y1: lerp(PANEL.y1, NEST.y1, v.n),
  };
  const place = (p: Point) => onStage(v, p);
  const ring = CIRCLE.map(([a, b]) => place([a, -b]));
  const spiral = SPIRAL().map(place);
  const midPath = rowOf("midpoint", COARSE).trail.map(place);
  const fourPath = rowOf("rk4", COARSE).trail.map(place);
  const paths: Record<keyof Shown, Point[]> = { euler: spiral, mid: midPath, four: fourPath };
  const share = (which: keyof Shown) => (which === growing ? Math.min(grow[which], insideOf(paths[which], box, half(st, PATH_WEIGHT))) : grow[which]);
  ink.soft.push(lineMark(st, ring, CIRCLE_WEIGHT));
  if (fade.euler > 0.01) ink.soft.push(lineMark(st, spiral, PATH_WEIGHT));
  if (fade.euler > 0.01 && z > 0.01) ink.hard.push(lineMark(st, spiral.slice(0, 2), STEP_WEIGHT));
  if (fade.mid * (1 - z) > 0.01) ink.soft.push(lineMark(st, midPath, PATH_WEIGHT));
  if (fade.four * (1 - z) > 0.01) ink.soft.push(lineMark(st, fourPath, PATH_WEIGHT));
  // a zoomed picture runs on to the edges of the canvas and is kept clear of the spring alone, so no edge but the canvas's cuts it, during a camera move or after; the whole picture fits its box without a zoom
  const ctx = pen.ctx;
  const rect = (b: Box) => ctx.rect(st.px(b.x0), st.py(b.y1), st.px(b.x1) - st.px(b.x0), st.py(b.y0) - st.py(b.y1));
  const gap = spaceOf(st).gap;
  const spring = springBox(v.n);
  const area: Box = { x0: -st.px(0) / st.unit, y0: (st.py(0) - pen.height) / st.unit, x1: (pen.width - st.px(0)) / st.unit, y1: st.py(0) / st.unit };
  const hole: Box = { x0: Math.max(area.x0, spring.x0 - gap), y0: Math.max(area.y0, spring.y0 - gap), x1: Math.min(area.x1, spring.x1 + gap), y1: Math.min(area.y1, spring.y1 + gap) };
  ctx.save();
  ctx.beginPath();
  rect(area);
  if (hole.x1 > hole.x0 && hole.y1 > hole.y0) rect(hole);
  ctx.clip("evenodd");
  sLine(pen, st, upTo(ring, circle), MUTED, CIRCLE_WEIGHT);
  withAlpha(pen, fade.euler, () => {
    const shown = upTo(spiral, share("euler"));
    withAlpha(pen, 1 - (1 - REST_DIM) * z, () => sLine(pen, st, shown, TWO, PATH_WEIGHT));
    sLine(pen, st, shown.slice(0, 2), TWO, z > 0 ? STEP_WEIGHT : PATH_WEIGHT);
  });
  withAlpha(pen, fade.mid * (1 - z), () => sLine(pen, st, upTo(midPath, share("mid")), SKY, PATH_WEIGHT));
  withAlpha(pen, fade.four * (1 - z), () => sLine(pen, st, upTo(fourPath, share("four")), ONE, PATH_WEIGHT));
  ctx.restore();
}

/** the end of Euler's path, joined to the start by a dashed line, and its error beside that line */
function drawEulerGap(pen: Pen, st: Stage, v: View, alpha: number, ink: Ink) {
  if (alpha < 0.01) return;
  const row = rowOf("euler", COARSE);
  const a = onStage(v, P0);
  const b = onStage(v, row.trail[row.trail.length - 1]);
  const sp = spaceOf(st);
  const text = L("Error {{e}}", { e: row.error.toFixed(2) });
  // a spot beside a point of a slanted line keeps the clear space from the whole line only when it stands twice as far
  const d = half(st, THIN) + 2 * sp.gap;
  const near = (sides: Side[]) => ALONG.flatMap((k) => spotsAround(pen, st, text, lerpPoint(a, b, k), d, sides, SIZE));
  ink.hard.push(lineMark(st, [a, b], THIN), dotMark(st, b, DOT));
  ink.tags.push({ text, spots: [...near(ACROSS), ...near(ASLANT)], alpha });
  withAlpha(pen, alpha, () => {
    pen.ctx.setLineDash(DASH);
    sLine(pen, st, [a, b], INK, THIN);
    pen.ctx.setLineDash([]);
    sDot(pen, st, b[0], b[1], DOT, TWO);
  });
}

/** small arrows beside the arc of the first step, inside the circle: the direction turns while the step is walked */
function drawTurning(pen: Pen, st: Stage, v: View, age: number, alpha: number, ink: Ink) {
  if (alpha < 0.01) return;
  const off = fit(st, BESIDE, BESIDE_PX);
  WHY_ARROWS.forEach(([a, b], i) => {
    const p = stateAt((H * (i + 1)) / 2);
    const at = onStage(v, p);
    const from: Point = [at[0] - p[0] * off, at[1] - p[1] * off];
    ink.hard.push(...arrowMarks(st, from, slope(p)));
    const show = ramp(age, a, b) * alpha;
    if (show < 0.01) return;
    withAlpha(pen, show, () => drawArrow(pen, st, from, slope(p), ARROW * ramp(age, a, b), INK));
  });
}

/**
 * the first step looked at closely: the arc of the circle it should follow, Euler's straight step,
 * and the gap between their ends, named beside the end of the step
 */
function drawCloseStep(pen: Pen, st: Stage, v: View, step: number, age: number, z: number, fade: Fade, ink: Ink) {
  const sp = spaceOf(st);
  const arcShown = step === 2 ? ramp(age, WHY_ARC[0], WHY_ARC[1]) : step > 2 ? 1 : fade.why;
  const arc = Array.from({ length: ARC_N + 1 }, (_, i) => onStage(v, stateAt((H * i) / ARC_N)));
  const end = onStage(v, stateAt(H));
  const euler = onStage(v, addPoint(P0, slope(P0), H));
  if (z * fade.why > 0.01) ink.hard.push(lineMark(st, arc, STEP_WEIGHT));
  withAlpha(pen, z * fade.why, () => sLine(pen, st, upTo(arc, arcShown), INK, STEP_WEIGHT));
  const turning = step === 2 ? 1 : step < 2 ? fade.why : leaving(2, age);
  drawTurning(pen, st, v, step === 2 ? age : Infinity, z * turning, ink);
  const keep = (step >= 2 ? 1 : fade.why) * z;
  if (keep < 0.01) return;
  const gap = (step === 2 ? ramp(age, WHY_GAP[0], WHY_GAP[1]) : 1) * keep;
  const text = L("Error of one step");
  ink.hard.push(lineMark(st, [euler, end], THIN), dotMark(st, euler, DOT), dotMark(st, end, DOT));
  ink.tags.push({ text, spots: spotsAround(pen, st, text, euler, DOT / st.unit + sp.gap, RIGHT_FIRST, SIZE), alpha: gap * ramp(z, LABEL_Z, 1) });
  withAlpha(pen, gap, () => {
    pen.ctx.setLineDash(DASH);
    sLine(pen, st, [euler, end], INK, THIN);
    pen.ctx.setLineDash([]);
    sDot(pen, st, euler[0], euler[1], DOT, TWO);
    sDot(pen, st, end[0], end[1], DOT, INK);
  });
}

/** the midpoint method on the close step: half a step to look ahead, the direction read there, then the whole step */
function drawCloseMid(pen: Pen, st: Stage, v: View, step: number, age: number, z: number, fade: Fade, ink: Ink) {
  const order = step === 3 ? age : Infinity;
  const keep = step === 3 ? 1 : step < 3 ? fade.mid : 1;
  const look = (step === 4 ? leaving(3, age) : 1) * keep * z;
  const sp = spaceOf(st);
  const halfway = addPoint(P0, slope(P0), H / 2);
  const ahead = slope(halfway);
  const a = onStage(v, P0);
  const m = onStage(v, halfway);
  const end = onStage(v, addPoint(P0, ahead, H));
  const text = L("Half a step");
  if (look > 0.01) {
    ink.hard.push(lineMark(st, [a, m], STEP_WEIGHT), ...arrowMarks(st, m, ahead));
    ink.tags.push({ text, spots: spotsAround(pen, st, text, m, DOT / st.unit + sp.gap, RIGHT_FIRST, SIZE), alpha: look * ramp(order, MID_READ[0], MID_READ[1]) * ramp(z, LABEL_Z, 1) });
  }
  if (keep * z > 0.01) ink.hard.push(lineMark(st, [a, end], STEP_WEIGHT), dotMark(st, end, DOT));
  const ghost = ramp(order, MID_GHOST[0], MID_GHOST[1]);
  withAlpha(pen, look * Math.min(1, ghost * 4), () => {
    pen.ctx.setLineDash(DASH);
    sLine(pen, st, [a, lerpPoint(a, m, ghost)], SKY, STEP_WEIGHT);
    pen.ctx.setLineDash([]);
  });
  const read = ramp(order, MID_READ[0], MID_READ[1]);
  withAlpha(pen, look * read, () => drawArrow(pen, st, m, ahead, ARROW * read, SKY));
  const walk = ramp(order, MID_STEP[0], MID_STEP[1]);
  withAlpha(pen, keep * z * Math.min(1, walk * 4), () => {
    sLine(pen, st, [a, lerpPoint(a, end, walk)], SKY, STEP_WEIGHT);
    if (walk >= 1) sDot(pen, st, end[0], end[1], DOT, SKY);
  });
}

/** the Runge-Kutta method on the close step: four places read in turn, then the step along their average */
function drawCloseFour(pen: Pen, st: Stage, v: View, step: number, age: number, z: number, fade: Fade, ink: Ink) {
  const order = step === 4 ? age : Infinity;
  const keep = (step === 4 ? 1 : step < 4 ? fade.four : 1) * z;
  if (keep < 0.01) return;
  const sp = spaceOf(st);
  const k1 = slope(P0);
  const p2 = addPoint(P0, k1, H / 2);
  const k2 = slope(p2);
  const p3 = addPoint(P0, k2, H / 2);
  const k3 = slope(p3);
  const p4 = addPoint(P0, k3, H);
  const k4 = slope(p4);
  const probes: [Point, Point][] = [[P0, k1], [p2, k2], [p3, k3], [p4, k4]];
  const mean: Point = [(k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6, (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6];
  const a = onStage(v, P0);
  const end = onStage(v, addPoint(P0, mean, H));
  ink.hard.push(lineMark(st, [a, end], STEP_WEIGHT));
  for (const [p, k] of probes) ink.hard.push(dotMark(st, onStage(v, p), DOT), ...arrowMarks(st, onStage(v, p), k));
  probes.forEach(([p, k], i) => {
    const show = ramp(order, FOUR_PROBES[i], FOUR_PROBES[i] + PROBE_T);
    const at = onStage(v, p);
    const label = String(i + 1);
    // the places left of the line of the step are named on their left first, the others on their right
    ink.tags.push({ text: label, spots: spotsAround(pen, st, label, at, DOT / st.unit + sp.gap, i >= 2 ? LEFT_FIRST : RIGHT_FIRST, SIZE), alpha: keep * show * ramp(z, LABEL_Z, 1) });
    if (show < 0.01) return;
    withAlpha(pen, keep * show, () => {
      drawArrow(pen, st, at, k, ARROW * show, ONE);
      sDot(pen, st, at[0], at[1], DOT, ONE);
    });
  });
  const walk = ramp(order, FOUR_STEP[0], FOUR_STEP[1]);
  withAlpha(pen, keep * Math.min(1, walk * 4), () => sLine(pen, st, [a, lerpPoint(a, end, walk)], ONE, STEP_WEIGHT));
}

/** a label broken into lines no wider than a width, at spaces and after hyphens */
function linesOf(pen: Pen, st: Stage, s: string, wide: number): string[] {
  const words = s.match(/[^\s-]+-?/g) ?? [s];
  const out: string[] = [];
  for (const w of words) {
    const last = out[out.length - 1];
    const joined = last === undefined ? w : last.endsWith("-") ? last + w : `${last} ${w}`;
    if (last !== undefined && roomOf(pen, st, joined, SIZE).w <= wide) out[out.length - 1] = joined;
    else out.push(w);
  }
  return out;
}

/** names under a slot, line under line, a gap under the base line */
function drawNames(pen: Pen, st: Stage, names: string[], x: number, wide: number, alpha: number) {
  const sp = spaceOf(st);
  const lines = names.flatMap((s) => linesOf(pen, st, s, wide));
  const tall = roomOf(pen, st, "0", SIZE).h;
  withAlpha(pen, alpha, () => {
    lines.forEach((s, i) => sText(pen, st, s, x, under(AREA.y0, tall, sp) - i * (tall + LINE_GAP), INK, "center", SIZE));
  });
}

const SHORT: Record<Method, string> = { euler: L("Euler"), midpoint: L("Midpoint"), rk4: L("Runge-Kutta") };
const COLOUR: Record<Method, () => string> = { euler: () => TWO, midpoint: () => SKY, rk4: () => ONE };
const slotOf = (i: number, n: number, x0 = AREA.x0, x1 = AREA.x1) => {
  const w = (x1 - x0) / n;
  return { x: x0 + w * (i + 0.5), w };
};
const fullOf = () => (AREA.y1 - AREA.y0) * FULL;

const chartX = (h: number) => lerp(AREA.x0, CHART_X1, (Math.log10(h) - LOG_H[0]) / (LOG_H[1] - LOG_H[0]));
const chartY = (e: number) => lerp(AREA.y0, AREA.y1, (Math.log10(Math.max(e, ROUNDING)) - LOG_E[0]) / (LOG_E[1] - LOG_E[0]));
const chartPoint = (r: Row): Point => [chartX(r.dt), chartY(r.error)];

/** the axis of errors counted in powers of ten, shared by the bars and the order chart: its line, its marks and its name */
function drawErrorAxis(pen: Pen, st: Stage, alpha: number, ink: Ink) {
  if (alpha < 0.01) return;
  const sp = spaceOf(st);
  const tall = roomOf(pen, st, "0", SIZE).h;
  const name: Spot = { x: AREA.x0 - sp.gap, y: over(AREA.y1, tall, sp), align: "right" };
  ink.hard.push(lineMark(st, [[AREA.x0, AREA.y0], [AREA.x0, AREA.y1]], THIN), { box: plateBox(pen, st, L("Error"), name) });
  withAlpha(pen, alpha, () => {
    sLine(pen, st, [[AREA.x0, AREA.y0], [AREA.x0, AREA.y1]], MUTED, THIN);
    for (const p of MARKS_E) sText(pen, st, `10${sup(p)}`, AREA.x0 - sp.gap, chartY(10 ** p), MUTED, "right", SIZE);
    sText(pen, st, L("Error"), name.x, name.y, MUTED, "right", SIZE);
  });
}

/**
 * the three errors as bars on the one axis of powers of ten. on entry the bars rise to the error at
 * the first number of steps, then shrink to the error at twice as many; an outline keeps the old
 * height and the factor stands above it. a press starts the next halving at once from where the
 * bars stand
 */
function drawBars(pen: Pen, st: Stage, k: number, clock: number, alpha: number, gather: number, named: number, ink: Ink) {
  const c = k === 0 ? clock : clock + BAR_SHRINK[0];
  const shown = alpha * (1 - gather);
  const sp = spaceOf(st);
  METHODS.forEach((how, i) => {
    const { x, w } = slotOf(i, METHODS.length);
    const old = chartY(rowOf(how, FIRST * 2 ** k).error);
    const now = chartY(rowOf(how, FIRST * 2 ** (k + 1)).error);
    const top = lerp(lerp(AREA.y0, old, ramp(c, BAR_GROW[0], BAR_GROW[1])), now, ramp(c, BAR_SHRINK[0], BAR_SHRINK[1]));
    const bw = w * BAR_SHARE * (1 - gather);
    const label = `÷${factorOf(how, k).toFixed(1)}`;
    if (shown > 0.01) {
      ink.hard.push({ box: { x0: x - bw / 2, y0: AREA.y0, x1: x + bw / 2, y1: old } });
      ink.tags.push({ text: label, spots: spotsAround(pen, st, label, [x, old], half(st, THIN) + sp.gap, ON_TOP, SIZE), alpha: shown * ramp(c, BAR_LABEL[0], BAR_LABEL[1]) });
    }
    withAlpha(pen, shown, () => {
      sBox(pen, st, x - bw / 2, AREA.y0, x + bw / 2, Math.max(top, AREA.y0 + LEAST_PX / st.unit), COLOUR[how]());
      if (c >= BAR_SHRINK[0]) sFrame(pen, st, x - bw / 2, AREA.y0, x + bw / 2, old, MUTED, THIN);
    });
    drawNames(pen, st, [SHORT[how]], x, w - sp.gap, shown * named);
  });
  withAlpha(pen, shown, () => sLine(pen, st, [[AREA.x0, AREA.y0], [AREA.x1, AREA.y0]], MUTED, THIN));
}

/** the axis of step lengths of the order chart, counted in powers of ten, with its marks and name */
function drawChartAxes(pen: Pen, st: Stage, alpha: number, ink: Ink) {
  if (alpha < 0.01) return;
  const sp = spaceOf(st);
  const tall = roomOf(pen, st, "0", SIZE).h;
  ink.hard.push(lineMark(st, [[AREA.x0, AREA.y0], [CHART_X1, AREA.y0]], THIN));
  withAlpha(pen, alpha, () => {
    sLine(pen, st, [[AREA.x0, AREA.y0], [CHART_X1, AREA.y0]], MUTED, THIN);
    // a mark whose number would come closer than a clear space to the one before is left out
    let edge = -Infinity;
    for (const h of MARKS_H) {
      const w = roomOf(pen, st, String(h), SIZE).w;
      if (chartX(h) - w / 2 < edge + SIDE_GAP * sp.gap) continue;
      sText(pen, st, String(h), chartX(h), under(AREA.y0, tall, sp), MUTED, "center", SIZE);
      edge = chartX(h) + w / 2;
    }
    sText(pen, st, L("Step length"), CHART_X1, under(AREA.y0, tall, sp) - tall - sp.gap, MUTED, "right", SIZE);
  });
}

/**
 * the order chart: each bar shrinks into a dot at its top, which glides across to its place at the
 * halving just shown, then its line grows out to the other step lengths, and its slope is written at its right end
 */
function drawChart(pen: Pen, st: Stage, clock: number, alpha: number, gather: number, ink: Ink) {
  const sp = spaceOf(st);
  METHODS.forEach((how, i) => {
    const pts = chart(how).map(chartPoint);
    const { x } = slotOf(i, METHODS.length);
    const top: Point = [x, pts[SHOWN][1]];
    const glide = ramp(clock, ORDER_DOTS[0], ORDER_DOTS[1]);
    const dot = lerpPoint(top, pts[SHOWN], glide);
    const grow = ramp(clock, ORDER_LINES[0], ORDER_LINES[1]) * (LEVELS - 1);
    const lo = Math.max(0, SHOWN - grow);
    const hi = Math.min(LEVELS - 1, SHOWN + grow);
    const line: Point[] = [];
    for (let j = Math.ceil(lo); j <= Math.floor(hi); j += 1) line.push(pts[j]);
    const edge = (u: number): Point => {
      const j = Math.min(LEVELS - 2, Math.floor(u));
      return lerpPoint(pts[j], pts[j + 1], u - j);
    };
    if (lo % 1 !== 0) line.unshift(edge(lo));
    if (hi % 1 !== 0) line.push(edge(hi));
    const shift = (p: Point): Point => [lerp(p[0], slotOf(how === "euler" ? 0 : 1, 2).x, gather), p[1]];
    const fadeOut = how === "midpoint" ? 1 - gather : 1;
    if (alpha * fadeOut > 0.01) ink.hard.push(lineMark(st, pts.map(shift), PATH_WEIGHT), ...pts.map((p) => dotMark(st, shift(p), DOT)));
    withAlpha(pen, alpha * fadeOut, () => {
      sLine(pen, st, line.map(shift), COLOUR[how](), PATH_WEIGHT);
      // until its line grows, the one dot is the one gliding from the top of its bar
      if (grow <= 0) sDot(pen, st, dot[0], dot[1], DOT, COLOUR[how]());
      else for (let j = Math.ceil(lo); j <= Math.floor(hi); j += 1) sDot(pen, st, shift(pts[j])[0], pts[j][1], DOT, COLOUR[how]());
    });
    const label = L("Slope {{s}}", { s: slopeAt(how).toFixed(1) });
    // the slopes are gone early in the gathering, before the lines come close enough to push a label to another side
    const named = alpha * (1 - ramp(gather, 0, SLOPES_GONE));
    if (named > 0.01) {
      ink.tags.push({ text: label, spots: spotsAround(pen, st, label, shift(pts[0]), DOT / st.unit + sp.gap, RIGHT_FIRST, SIZE), alpha: named * ramp(clock, ORDER_LABELS[0], ORDER_LABELS[1]) });
    }
  });
}

/** the readings each method needs for the accuracy asked for: the steps it needs times the readings of one step, as bars on one scale */
function drawCost(pen: Pen, st: Stage, clock: number, aim: { from: number; to: number; s: number }, alpha: number, ink: Ink) {
  const sp = spaceOf(st);
  const full = fullOf();
  const pair: Method[] = ["euler", "rk4"];
  const total = (how: Method, a: number) => fewest(how, a) * readsOf(how);
  const most = (a: number) => Math.max(...pair.map((how) => total(how, a)));
  const grow = ramp(clock, COST_BARS[0], COST_BARS[1]);
  pair.forEach((how, i) => {
    const { x, w } = slotOf(i, pair.length);
    const h = lerp((full * total(how, aim.from)) / most(aim.from), (full * total(how, aim.to)) / most(aim.to), aim.s) * grow;
    const bw = w * BAR_SHARE;
    const count = Math.round(lerp(total(how, aim.from), total(how, aim.to), aim.s));
    const label = num(count);
    if (alpha > 0.01) {
      ink.hard.push({ box: { x0: x - bw / 2, y0: AREA.y0, x1: x + bw / 2, y1: AREA.y0 + h } });
      ink.tags.push({ text: label, spots: spotsAround(pen, st, label, [x, AREA.y0 + h], sp.gap, ON_TOP, SIZE), alpha: alpha * ramp(clock, COST_LABELS[0], COST_LABELS[1]) });
    }
    withAlpha(pen, alpha, () => sBox(pen, st, x - bw / 2, AREA.y0, x + bw / 2, AREA.y0 + Math.max(h, LEAST_PX / st.unit), COLOUR[how]()));
    drawNames(pen, st, [SHORT[how], L("{{n}} a step", { n: readsOf(how) })], x, w - sp.gap, alpha * ramp(clock, COST_BARS[0], COST_LABELS[1]));
  });
  withAlpha(pen, alpha * grow, () => sLine(pen, st, [[AREA.x0, AREA.y0], [AREA.x1, AREA.y0]], MUTED, THIN));
  withAlpha(pen, alpha * ramp(clock, COST_TITLE[0], COST_TITLE[1]), () => {
    sText(pen, st, L("Readings in one turn"), AREA.x0, over(AREA.y1, roomOf(pen, st, "0", SIZE).h, sp), MUTED, "left", SIZE);
  });
}

/** every label of the frame, after every mark: each takes its first spot clear of the marks and of the labels placed before it */
function drawTags(pen: Pen, st: Stage, ink: Ink) {
  for (const tag of ink.tags) {
    const { spot, box } = placeOf(pen, st, tag.text, tag.spots, ink.hard, ink.soft, SIZE);
    ink.hard.push({ box });
    withAlpha(pen, tag.alpha, () => plate(pen, st, tag.text, spot.x, spot.y, spot.align));
  }
}

export function draw(pen: Pen, _data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const step = set.step;
  const age = ageOf(step, t, playing);
  const v = cameraOf(viewOf(step, age), t, playing);
  const z = clamp01((Math.log(v.s) - Math.log(OPEN.s)) / (Math.log(ZOOM.s) - Math.log(OPEN.s)));
  const ink: Ink = { hard: [], soft: [], tags: [] };

  const orbit = step === 0 || step === 8;
  const angle = orbit ? angleOf(age) : 0;
  const state = stateAt(angle);
  const opening = step === 0 ? ramp(age, 0, GROW_TO) : 1;
  drawSpring(pen, st, state[0], opening, fade.phase, v.n, ink);

  const grow: Shown = {
    euler: step === 1 ? ramp(age, EULER[0], EULER[1]) : 1,
    mid: step === 3 ? ramp(age, MID_PATH[0], MID_PATH[1]) : 1,
    four: step === 4 ? ramp(age, FOUR_PATH[0], FOUR_PATH[1]) : 1,
  };
  withAlpha(pen, fade.phase, () => {
    // the axes and their names belong to the opening picture and fold away as Euler's path widens the view, gone before its error is named, so that label never moves
    const folded = step === 1 ? 1 - ramp(age, EULER[0], EULER_LABEL[0]) : 1;
    drawAxes(pen, st, v, step <= 1 ? folded * (1 - ramp(z, 0, AXES_Z)) * (1 - v.n) * clamp01((v.s - WIDE().s) / (OPEN.s - WIDE().s)) : 0, ink);
    drawPlane(pen, st, v, z, grow, step <= 1 ? "euler" : step === 3 ? "mid" : step === 4 ? "four" : null, fade, opening, ink);
    if (z > 0.01) {
      drawCloseStep(pen, st, v, step, age, z, fade, ink);
      drawCloseMid(pen, st, v, step, age, z, fade, ink);
      drawCloseFour(pen, st, v, step, age, z, fade, ink);
    }
    const start = onStage(v, P0);
    const ring = ringOf(st, v);
    ink.hard.push({ pts: [start], r: ring + half(st, THIN) });
    sRing(pen, st, start[0], start[1], ring, INK, THIN);
    const pointShown = orbit ? 1 : 1 - ramp(z, 0, LABEL_Z);
    const at = onStage(v, state);
    if (pointShown > 0.01) ink.hard.push(dotMark(st, at, POINT));
    withAlpha(pen, pointShown, () => sDot(pen, st, at[0], at[1], POINT, INK));
  });
  const gapShown = step === 1 ? ramp(age, EULER_LABEL[0], EULER_LABEL[1]) : step === 2 ? leaving(1, age) : 0;
  drawEulerGap(pen, st, v, gapShown * fade.euler, ink);

  // the axes beside the corner come in only once the picture has moved into it, so its paths never cross their marks and names
  const nested = ramp(v.n, SETTLED, 1);
  if (step === 5) {
    drawErrorAxis(pen, st, fade.bars * nested, ink);
    drawBars(pen, st, set.halve, Math.min(age, pressAge(set.halve, t, playing)), fade.bars, 0, 1, ink);
  }
  if (step === 6) {
    const clock = age;
    drawErrorAxis(pen, st, fade.bars * nested, ink);
    drawBars(pen, st, 0, Infinity, fade.bars, ramp(clock, ORDER_DOTS[0], ORDER_DOTS[1]), 1 - ramp(clock, ORDER_NAMES[0], ORDER_NAMES[1]), ink);
    drawChartAxes(pen, st, fade.order * nested * ramp(clock, ORDER_AXES[0], ORDER_AXES[1]), ink);
    drawChart(pen, st, clock, fade.order, 0, ink);
  }
  if (step === 7) {
    const gather = ramp(age, COST_GATHER[0], COST_GATHER[1]);
    drawErrorAxis(pen, st, fade.order * nested * (1 - gather), ink);
    drawChartAxes(pen, st, fade.order * nested * (1 - gather), ink);
    drawChart(pen, st, Infinity, fade.order * nested * (1 - ramp(age, COST_FADE[0], COST_FADE[1])), gather, ink);
    drawCost(pen, st, age, aimOf(set.aim, t, playing), fade.cost, ink);
  }
  if (step === 8) drawCost(pen, st, Infinity, aimOf(set.aim, t, playing), fade.cost * (1 - ramp(age, 0, NEXT_WAIT)), ink);
  drawTags(pen, st, ink);
}
