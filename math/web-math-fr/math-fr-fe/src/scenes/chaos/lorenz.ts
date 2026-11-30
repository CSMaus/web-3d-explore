import type { Pen } from "@/components/Plot";
import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num } from "@/lib/storyline";
import { fit, half, over, roomOf, spaceOf, under } from "@/scenes/chaos/field";
import type { Box, Mark, Spot } from "@/scenes/chaos/field";
import { CLEAR, CLEAR_PX, before, drawLabels, forget, frame, heldOf, rebase, seen } from "@/scenes/chaos/phase";
import type { Label } from "@/scenes/chaos/phase";
import { slopeOf } from "@/scenes/chaos/solvers";
import { STAGE_H, STAGE_W, clamp01, lerp, ramp, sDot, sFrame, sLine, sRing, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/chaos/lorenz";
import { integrate, lorenz } from "@/systems/flow";
import type { Path } from "@/systems/flow";

type Point = [number, number];

export type Values = { runs: number; smaller: number; rho: number };
/** the heating the calm step opens with: the page's medium heating */
export const MEDIUM = 20;
export const STRONG = 28;
export const DEFAULTS: Values = { runs: 0, smaller: 3, rho: MEDIUM };
export type Data = { values: Values };
/** how many tenfold steps smaller the second starting gap can be made */
export const SMALLER: [number, number] = [1, 3];

// the page's equations, its step, and the steps it runs before it draws, so the story starts where the page does
const SIGMA = 10;
const BETA = 8 / 3;
const DT = 0.004;
const DISCARD = 4000;
const YEAR = 1963;
/** the two starts differ by this much in the first number */
export const GAP = 1e-8;
// the gap counts as the size of the wings at 10: the power of ten of that
const CEIL = 1;
const TAU_MAX = 45;
const COUNT = Math.round(TAU_MAX / DT);
// one sample of the gap every this many steps
const EVERY = 10;
const SAMPLE = DT * EVERY;
// the straight climb is fitted over the whole climb, from the start up to a gap of 1
const FIT_TOP = 0;
// the forecast lengths of the scale of the meaning step, for these numbers of digits measured
const DIGITS = [8, 11];

// the story's own time, in units of the system's time a second, and where each step stops it
const RATE = 2.5;
const MODEL_UNTIL = 10;
const GAP_UNTIL = 15;
const SPLIT_UNTIL = 32;
const CALM_UNTIL = 32;
// the bounded rates of the held quantities, a second: shares, stage units, units of time, powers of ten, tenfold steps
const SETTLE = 0.4;
const POS_RATE = 80;
const TAU_RATE = 8;
const TAU2_RATE = 30;
// the paths of strong heating come back over this time on the last step when the calm step was left on a lower heating
const CROSS = 0.8;
// the brace comes in over this much of the story's time once the gap has reached the size of the wings
const BRACE_IN = 1;
const LO_RATE = 8;
const K_RATE = 3;
const SWAP_RATE = 4;
const LATE = 1e4;

const ROLL_R = 10;
const SPOKES = 4;
const SPOKE = 0.85;
const ROLL_K = 0.3;
const X_FULL = 12;
const ARROW_LEN = 5;
const HEAD = 1.4;
const HEAD_ANGLE = 0.5;
/**
 * where the parts of the picture stand: the heated layer, the chart of the gap, the close view of the two starts, the
 * space of states once the chart is on (the part of the picture the page's three-dimensional drawing is put in), and
 * the foot of that space while the chart is away
 */
type Lay = { layer: Box; rest: Box; graph: Box; inset: Point; space: Box; away: number };
// a picture as wide as the stage or wider: the layer at the top left, the space on the right, over the whole height
// while the chart is away and above the chart once it is on, the chart along the bottom
const WIDE_LAYER: Box = { x0: 2, y0: 47, x1: 32, y1: 73 };
const WIDE: Lay = { layer: WIDE_LAYER, rest: WIDE_LAYER, graph: { x0: 19, y0: 7, x1: 97, y1: 24 }, inset: [18, 18], space: { x0: 40, y0: 39, x1: 100, y1: 75 }, away: 2 };
// a picture taller than the stage, as on a phone, uses the room above and below the stage. while the chart is away the
// space fills the top down to the stage's foot and the layer and the close view stand in the room below; once the chart
// is on, the space is across the top, the layer in the middle and the chart along the bottom. heights below the stage
// are counted from the foot of the room
const TALL_FROM = 20;
const TALL_LAYER: Box = { x0: 30, y0: 31, x1: 70, y1: 55 };
const TALL_REST = { x0: 52, x1: 92, foot: 9, high: 24 };
const TALL_FOOT = 12;
const TALL_CEIL = 4;
const TALL_SPACE = 58;
const TALL_AWAY = 0;
const TALL_TOP = 1;
const TALL_INSET = { x: 22, foot: 25 };
// the room of the picture as last drawn, in pixels, and how many stage units it reaches above and below the stage
const room = { w: 4, h: 3, ext: 0 };
function layOf(): Lay {
  const e = room.ext;
  if (e < TALL_FROM) return WIDE;
  const rest = { x0: TALL_REST.x0, y0: TALL_REST.foot - e, x1: TALL_REST.x1, y1: TALL_REST.foot - e + TALL_REST.high };
  return { layer: TALL_LAYER, rest, graph: { ...WIDE.graph, y0: TALL_FOOT - e, y1: TALL_CEIL }, inset: [TALL_INSET.x, TALL_INSET.foot - e], space: { x0: 0, y0: TALL_SPACE, x1: STAGE_W, y1: STAGE_H + e - TALL_TOP }, away: TALL_AWAY };
}
const lerpBox = (a: Box, b: Box, k: number): Box => ({ x0: lerp(a.x0, b.x0, k), y0: lerp(a.y0, b.y0, k), x1: lerp(a.x1, b.x1, k), y1: lerp(a.y1, b.y1, k) });
const SPACE_RATE = 100;
const SPACE_SEP = 3;
const ROLL_MOVE = 1.5;
/** how close the page's drawing in three dimensions stands to the sphere it is fitted to */
export const ZOOM = 1;
const T_MAX = 32;
const HI = 1.6;
const LO = -8;
const CALM_LO = -12;
const TIME_TICKS = [10, 20];
const Y_TICKS = [LO];
// the powers of ten named at the foot of the chart when it reaches below 10⁻⁸, and how far above the foot each starts to show
const LOWS = [LO - SMALLER[1], CALM_LO];
const LOW_IN = 0.3;
const BRACE_UP = 1.5;
const BRACE_TICK = 0.8;
const MARK_GROW = 0.4;
const INSET_R = 8;
const INSET_SEP = 4.5;

const SIZE = 2.2;
const THIN = 1;
const CURVE = 2;
const HOT = 3;
const COOL = 2;
const DOT = 3;
const POINT = 4;
const DASH = [5, 4];
const DOTS = [2, 3];
const DIM = 0.25;
const HEAD_DIM = 0.4;

// the clock of each step's order, in seconds from its entry
const GROW: [number, number] = [0, 0.6];
const INSET_IN: [number, number] = [0.2, 0.8];
const CAPTION_IN: [number, number] = [0.3, 0.6];
const SEP_IN: [number, number] = [0.6, 1.2];
const GAP_LABEL: [number, number] = [1.0, 1.3];
const AXES_IN: [number, number] = [0.3, 0.9];
const TICKS_OUT: [number, number] = [0, 0.3];
const TICKS_BACK: [number, number] = [0.45, 0.75];
const DIGITS_IN: [number, number] = [0.3, 0.9];
const DIM_IN: [number, number] = [0.2, 1.0];

/** a line, point or box drawn, by name, as a label keeps clear of it */
type Seen = { key: string; m: Mark; a: number };
/** a label and the names of the lines it stands next to, which it is placed clear of by its spot */
type Asked = { s: string; spot: Spot; alpha: number; colour: string; skip: string[] };
// the lines that never rise above the size of the wings, under a label set over it; and those that start at the corner of the axes, beside the powers of ten
const UNDER_CEILING = ["ceiling", "curve", "now", "dots", "steady", "second", "second line"];
const AT_AXIS = ["x axis", "y axis", "curve", "now", "steady", "second", "second line"];
// the lines that never reach below the foot of the chart, over the labels set under it
const AT_FOOT = ["x axis", "curve", "now", "dots", "steady", "second", "second line"];

const fieldOf = (rho: number) => lorenz(SIGMA, rho, BETA);

let first: number[] | null = null;
/** the page's first state: the start (1, 1, 1) run for the steps the page throws away */
function startOf(): number[] {
  if (!first) first = Array.from(integrate(fieldOf(STRONG), [1, 1, 1], DT, 1, "rk4", DISCARD).xs);
  return first;
}

const paths = new Map<string, Path>();
/** the path from the page's first state moved by a gap in the first number, at a heating, by the page's own integrator */
export function pathOf(rho: number, gap: number): Path {
  const key = `${rho} ${gap}`;
  const known = paths.get(key);
  if (known) return known;
  const s = startOf();
  const p = integrate(fieldOf(rho), [s[0] + gap, s[1], s[2]], DT, COUNT, "rk4");
  paths.set(key, p);
  return p;
}

const gaps = new Map<string, Float64Array>();
/** the power of ten of the distance between the two paths, one sample every few steps */
export function logsOf(rho: number, gap: number): Float64Array {
  const key = `${rho} ${gap}`;
  const known = gaps.get(key);
  if (known) return known;
  const a = pathOf(rho, 0).xs;
  const b = pathOf(rho, gap).xs;
  const n = Math.floor((COUNT - 1) / EVERY) + 1;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = i * EVERY * 3;
    out[i] = Math.log10(Math.max(Math.hypot(b[k] - a[k], b[k + 1] - a[k + 1], b[k + 2] - a[k + 2]), 1e-18));
  }
  gaps.set(key, out);
  return out;
}

const logAt = (logs: Float64Array, tau: number) => {
  const k = Math.max(0, Math.min(logs.length - 1, tau / SAMPLE));
  const i = Math.min(logs.length - 2, Math.floor(k));
  return lerp(logs[i], logs[i + 1], k - i);
};

let climb = 0;
/**
 * the time the gap takes to grow tenfold: the slope of its power of ten against time, fitted by least squares over
 * the climb from the start until the gap reaches 1. the fit of the solvers page fits a power law, and a straight climb in time is a power
 * law in e to the time
 */
export function tenfoldOf(): number {
  if (!climb) {
    const logs = logsOf(STRONG, GAP);
    const rows: { dt: number; error: number }[] = [];
    for (let i = 0; i < logs.length && logs[i] < FIT_TOP; i += 1) rows.push({ dt: Math.exp(i * SAMPLE), error: 10 ** logs[i] });
    climb = slopeOf(rows);
  }
  return Math.LN10 / climb;
}
/** the tenfold time as the story says it, to a tenth */
export const tenfoldShown = () => Number(tenfoldOf().toFixed(1));
/** how many tenfold steps take the gap from the start to the size of the wings */
export const stepsUp = () => Math.round(CEIL - Math.log10(GAP));

let rounds: { at: number; right: boolean }[] | null = null;
/**
 * each turn of the first path round a wing: the sample at which it starts (the bottom of the turn, where the third
 * number is lowest, or the start of the path for the turn under way there) and the wing it is on (the sign of the
 * first number at its top, where the third number peaks), so the turn under way is always counted
 */
function roundsOf(): { at: number; right: boolean }[] {
  if (rounds) return rounds;
  const xs = pathOf(STRONG, 0).xs;
  const out: { at: number; right: boolean }[] = [];
  let low = 0;
  for (let i = EVERY; i + EVERY < COUNT; i += EVERY) {
    const z = xs[i * 3 + 2];
    const was = xs[(i - EVERY) * 3 + 2];
    const next = xs[(i + EVERY) * 3 + 2];
    if (z < was && z <= next) low = i / EVERY;
    if (z > was && z >= next) out.push({ at: low, right: xs[i * 3] > 0 });
  }
  rounds = out;
  return out;
}
const WINGS_SHOWN = 4;
/** the turns made up to a time, grouped by wing in the order they came: how many turns on each wing before it crossed */
function wingsUpTo(tau: number): string {
  const upTo = tau / SAMPLE;
  const runs: { right: boolean; n: number }[] = [];
  for (const r of roundsOf()) {
    if (r.at > upTo) break;
    const last = runs[runs.length - 1];
    if (last && last.right === r.right) last.n += 1;
    else runs.push({ right: r.right, n: 1 });
  }
  return runs
    .slice(-WINGS_SHOWN)
    .map((r) => `${r.right ? "▶" : "◀"}${r.n}`)
    .join(" ");
}

const cums = new Map<string, Float64Array>();
/** how far the roll has turned up to each sample: the first number, its speed, summed over time */
function cumOf(rho: number): Float64Array {
  const key = `${rho}`;
  const known = cums.get(key);
  if (known) return known;
  const xs = pathOf(rho, 0).xs;
  const n = Math.floor((COUNT - 1) / EVERY) + 1;
  const out = new Float64Array(n);
  for (let i = 1; i < n; i += 1) out[i] = out[i - 1] + xs[(i - 1) * EVERY * 3] * SAMPLE;
  cums.set(key, out);
  return out;
}

export function build(values: Values): Data {
  return { values };
}

export function applyAct(set: Set, values: Values, act: Act | null): Set {
  if (act === "run") return { ...set, runs: values.runs };
  if (act === "smaller") return { ...set, smaller: values.smaller };
  if (act === "heat") return { ...set, rho: values.rho };
  return set;
}

export function onStep(): Values {
  return DEFAULTS;
}

/** a number to a tenth, without a trailing zero */
const tenth = (v: number) => String(Number(v.toFixed(1)));

// the story's own time as last drawn, for the line above the picture, and how much of the paths was shown
const view = { tau: 0, live: 1 };
/** the forecast to the size of the wings as the story says it, to a whole unit */
const forecast = () => Math.round(stepsUp() * tenfoldShown());

export function topLine(top: Top, _data: Data, set: Set): string {
  const tf = tenfoldShown();
  switch (top) {
    case "model":
      return L("Lorenz, {{year}}: {{n}} equations", { year: YEAR, n: fieldOf(STRONG)([1, 1, 1], 0).length });
    case "path":
      return L("Turns per wing: {{list}}", { list: wingsUpTo(view.tau) });
    case "twin":
      return L("Second start: {{gap}} away", { gap: GAP.toFixed(8) });
    case "gap":
      return L("Gap ×10 every {{t}} time units", { t: tf.toFixed(1) });
    case "split":
      return `${GAP.toFixed(8)} → ${10 ** CEIL}: ${stepsUp()} × ${tf.toFixed(1)} = ${tenth(stepsUp() * tf)} ≈ ${forecast()}`;
    case "smaller":
      return L("{{m}} times smaller: +{{d}} = {{k}} × {{t}}", { m: num(10 ** set.smaller), k: set.smaller, t: tf.toFixed(1), d: tenth(set.smaller * tf) });
    case "meaning":
      return L("{{a}} digits: {{b}}", { a: DIGITS.join(", "), b: DIGITS.map((n) => tenth((n + 1) * tf)).join(", ") });
  }
}

// the step on show, the clock time its order counts from, the step before it, and whether it came on show while the story stood still
const entry = { step: -1, at: 0, from: -1, still: false };
// the clock time the step came on show, so a picture that starts again, with its clock from zero, is known
const clock = { entry: 0 };
// the count of runs of both starts seen, and when the last one started
const run = { runs: 0, at: 0 };
// the heating the paths are drawn at, when its run started, and the entry of the step it was changed in
const swap = { rho: STRONG, at: 0, entry: -1 };
// the paths of a lower heating the calm step was left on: their heating, how far they had run, and the clock time the last step took over from them
const leave = { rho: STRONG, tau: 0, alpha: 0, at: -Infinity };
// the angle the roll is drawn at, the turn of the path it was last read from, and the heating of that path
const roll = { angle: 0, raw: 0, rho: STRONG };

/**
 * the seconds since the step came on show, and whether the picture is shown whole. a step that comes on show while the
 * story stands still, as when it starts still for a reader who asked for less motion, is shown whole, and goes on from
 * its end once the story moves. a stop while the story moves holds the picture as it stands: its time stands, so
 * nothing moves and nothing jumps, and it goes on from there
 */
function ageOf(step: number, runs: number, t: number, playing?: boolean): { age: number; still: boolean } {
  if (t < clock.entry) {
    forget();
    clock.entry = t;
    Object.assign(entry, { step: -1, at: t, from: -1, still: false });
    Object.assign(run, { runs: 0, at: t });
    Object.assign(swap, { rho: STRONG, at: t, entry: -1 });
    Object.assign(leave, { rho: STRONG, tau: 0, alpha: 0, at: -Infinity });
    Object.assign(roll, { angle: 0, raw: 0, rho: STRONG });
  }
  const stopped = playing === false;
  if (step !== entry.step) {
    entry.from = entry.step;
    entry.step = step;
    entry.at = t;
    clock.entry = t;
    entry.still = stopped;
    rebase(t);
    run.at = t;
    // the last step takes over from paths of a lower heating at once, their own picture crossing into that of strong heating
    if (step === 8 && swap.rho !== STRONG && !stopped) {
      Object.assign(leave, { rho: swap.rho, tau: view.tau, alpha: view.live, at: t });
      Object.assign(swap, { rho: STRONG, at: -Infinity, entry: -1 });
    }
  }
  if (entry.still && !stopped) {
    const was = entry.at;
    entry.at -= LATE;
    if (run.at >= was) run.at -= LATE;
    if (swap.at >= was) swap.at -= LATE;
    if (swap.entry === was) swap.entry = entry.at;
    entry.still = false;
  }
  if (runs !== run.runs) {
    run.runs = runs;
    run.at = t;
  }
  return { age: entry.still ? Infinity : t - entry.at, still: entry.still };
}

/** the three axes of the space of states, from one corner of the box the paths of every heating live in */
const CORNER = [-18, -24, 0];
const REACH = [18, 24, 45];
const axis = (k: number): Path => {
  const xs = new Float64Array([...CORNER, ...CORNER]);
  xs[3 + k] = REACH[k];
  return { xs, dim: 3, count: 2, dt: DT };
};
const AXES: Path[] = [axis(0), axis(1), axis(2)];

/**
 * what the page's three-dimensional drawing shows: the two paths from where their trail starts, the axes, how strongly
 * each is drawn, the number of the set of paths, and the part of the stage it is drawn in, as shares: left, top, width, height
 */
export type Orbit = { paths: Path[]; colours: string[]; reveal: number; from: number; lineAlpha: number[]; headAlpha: number[]; version: number; port: [number, number, number, number] };

/** everything the picture shows at a moment, worked out once for the canvas and once for the drawing in three dimensions */
type Now = {
  step: number;
  age: number;
  back: boolean;
  fade: Fade;
  tau: number;
  from: number;
  rho: number;
  live: number;
  strongIn: number;
  old: number;
  pLine: number;
  pHead: number;
  qLine: number;
  qHead: number;
  axes: number;
  rollAlpha: number;
  rollSize: number;
  lay: Lay;
  layer: Box;
  space: Box;
  inset: { x: number; y: number; r: number; sep: number; caption: number; label: number };
  grow: number;
  lo: number;
  steady: number;
  brace: number;
  k: number;
  tau2: number;
  second: number;
  wings: number;
  ticks: number;
  digits: number;
  loLabel: number;
  lows: number[];
};

function nowOf(given: Fade, set: Set, t: number, playing?: boolean): Now {
  const step = set.step;
  const { age, still } = ageOf(step, set.runs, t, playing);
  const back = entry.from > step;
  const fresh = !back;
  const hold = (key: string, plan: (a: number) => number, rate = 1 / SETTLE) => heldOf(key, plan(age), plan(LATE), t, still, rate);
  // the parts of the picture are held too, so a stop, which settles the page's own fades at once, moves nothing
  const fade: Fade = { roll: hold("fade roll", () => given.roll), space: hold("fade space", () => given.space), chart: hold("fade chart", () => given.chart) };

  // the heating: a change fades the paths out, swaps them, and runs the new ones from their start
  const target = step === 7 ? set.rho : STRONG;
  const swapping = target !== swap.rho;
  const live = heldOf("live", swapping ? 0 : 1, swapping ? 0 : 1, t, still, SWAP_RATE, true);
  view.live = live;
  let swapped = false;
  if (swapping && (live < 0.02 || still)) {
    Object.assign(swap, { rho: target, at: still ? -Infinity : t, entry: still ? -1 : entry.at });
    swapped = true;
  }
  // on the last step taken over from a lower heating, the paths of strong heating come in at their full length while the others fade where they stand
  const crossing = step === 8 && leave.at === t;
  if (crossing) {
    heldOf("strong in", 0, 0, t, true, 1 / CROSS, true);
    heldOf("left paths", leave.alpha, leave.alpha, t, true, 1 / SETTLE, true);
  }
  const strongIn = heldOf("strong in", 1, 1, t, still, 1 / CROSS, true);
  const old = heldOf("left paths", 0, 0, t, still, 1 / SETTLE, true);

  // the story's own time, held: it runs on at its rate, and goes back along the path at a bounded rate
  const runOff = run.at - entry.at;
  const swapOff = swap.at - entry.at;
  const pathFrom = before.get("tau") ?? 0;
  const tauPlan = (a: number) => {
    switch (step) {
      case 0:
        return Math.min(a * RATE, MODEL_UNTIL);
      case 1:
        return Math.min(pathFrom + a * RATE, TAU_MAX);
      case 2:
        return 0;
      case 3:
        return Math.min(Math.max(0, a - runOff) * RATE, GAP_UNTIL);
      case 4:
        return Math.min(GAP_UNTIL + a * RATE, SPLIT_UNTIL);
      case 7:
        return Math.min(Math.max(0, a - swapOff) * RATE, CALM_UNTIL);
      default:
        return SPLIT_UNTIL;
    }
  };
  // paths swapped on this entry start again from their start, unseen, and grow from there no faster than the time can run
  const regrow = (a: number) => (swap.entry === entry.at && !still ? Math.max(0, a - swapOff) * (step === 7 ? RATE : TAU_RATE) : Infinity);
  // it heads for the plan of this moment, not for where the plan settles, since a step that replays goes back before it
  // goes on; it goes back along the path at a bounded rate whatever the length, so a long trail is taken back, not cut
  const tauNow = Math.min(tauPlan(age), regrow(age));
  const tau = heldOf("tau", tauNow, tauNow, t, still || swapped || crossing, TAU_RATE, true);
  view.tau = tau;

  const dimOf = (a: number, low: number) => lerp(1, low, ramp(a, DIM_IN[0], DIM_IN[1]));
  const pLine = hold("p line", (a) => (step === 0 ? 0 : step === 8 ? dimOf(a, DIM) : 1));

  // where the trail starts: where the point stood when the step of the path came on, at the start once both run. while
  // the trail is not drawn its start moves at once, since nothing of it is seen
  const hidden = pLine < 0.02;
  const fromPlan = step === 0 ? (hidden ? 0 : (before.get("from") ?? 0)) : step === 1 && entry.from === 0 ? pathFrom : step <= 2 ? (before.get("from") ?? 0) : 0;
  const from = Math.min(heldOf("from", fromPlan, fromPlan, t, still || swapped || hidden, TAU_RATE, true), tau);
  frame.set("from", from);

  const pHead = hold("p head", (a) => (step === 8 ? dimOf(a, HEAD_DIM) : 1));
  const qLine = hold("q line", (a) => (step < 3 ? 0 : step === 8 ? dimOf(a, DIM) : 1));
  const qHead = heldOf("q head", step === 2 ? (tau < 0.05 ? 1 : 0) : step > 2 ? (step === 8 ? dimOf(age, HEAD_DIM) : 1) : 0, step >= 2 ? (step === 8 ? HEAD_DIM : 1) : 0, t, still, 1 / SETTLE);
  const axes = hold("axes", (a) => (step === 0 && fresh ? ramp(a, GROW[0], GROW[1]) : 1));
  const rollAlpha = hold("roll", (a) => (step === 8 ? dimOf(a, DIM) : 1)) * fade.roll;
  const rollSize = hold("roll size", (a) => (step === 0 && fresh ? ramp(a, GROW[0], GROW[1]) : 1));

  // the close view of the two starts: it opens on the twin step and slides into the first point of the chart as the chart grows
  const loTarget = step === 5 ? LO - set.smaller : step === 7 ? CALM_LO : LO;
  const lo = heldOf("lo", loTarget, loTarget, t, still, LO_RATE);
  const lay = layOf();
  const graph = lay.graph;
  const origin: Point = [graph.x0, graph.y0 + ((Math.log10(GAP) - lo) / (HI - lo)) * (graph.y1 - graph.y0)];
  const inset = {
    x: hold("inset x", () => (step >= 3 ? origin[0] : lay.inset[0]), POS_RATE),
    y: hold("inset y", () => (step >= 3 ? origin[1] : lay.inset[1]), POS_RATE),
    r: hold("inset r", (a) => (step === 2 ? ramp(a, INSET_IN[0], INSET_IN[1]) : 0)),
    sep: hold("inset sep", (a) => (step === 2 ? ramp(a, SEP_IN[0], SEP_IN[1]) : 0)),
    caption: hold("inset caption", (a) => (step === 2 ? ramp(a, CAPTION_IN[0], CAPTION_IN[1]) : 0)),
    label: hold("inset label", (a) => (step === 2 ? ramp(a, GAP_LABEL[0], GAP_LABEL[1]) : 0)),
  };

  // the chart: its axes grow on the step of the gap, the straight climb and its marks, the second gap, the scale of digits
  const grow = hold("grow", (a) => (step < 3 ? 0 : step === 3 && fresh ? ramp(a, AXES_IN[0], AXES_IN[1]) : 1)) * fade.chart;
  // the space of states takes the whole height while the chart is away, moves up before the chart comes, and comes
  // down only as far as the chart has left
  const spaceY = hold("space y", () => (step >= 3 ? lay.space.y0 : lay.away), SPACE_RATE);
  // the layer moves between its place beside the close view and its place over the chart, slower than the space moves
  const layer = lerpBox(lay.rest, lay.layer, hold("roll at", () => (step >= 3 ? 1 : 0), ROLL_MOVE));
  const space: Box = { ...lay.space, y0: Math.max(spaceY, lerp(lay.away, lay.space.y0, clamp01(grow * 2)), lay.rest === lay.layer ? -Infinity : layer.y1 + SPACE_SEP) };
  // the straight climb is the one of strong heating: it comes only once the paths of strong heating are back
  const steady = hold("steady", () => (step >= 3 && step !== 7 && swap.rho === STRONG ? 1 : 0));
  const tf = tenfoldShown();
  // the brace comes once the gap has reached the size of the wings on its way up: a gap that goes back first, on Back, brings no brace
  const bracePlan = step === 4 ? ramp(Math.min(tau, tauNow), stepsUp() * tf, stepsUp() * tf + BRACE_IN) : 0;
  const brace = heldOf("brace", bracePlan, bracePlan, t, still, 1 / SETTLE);
  const k = heldOf("k", step === 5 ? set.smaller : SMALLER[1], step === 5 ? set.smaller : SMALLER[1], t, still, K_RATE);
  const tau2 = heldOf("tau2", step === 5 || step === 6 ? SPLIT_UNTIL : 0, step === 5 || step === 6 ? SPLIT_UNTIL : 0, t, still, TAU2_RATE, true);
  const second = hold("second", () => (step === 5 ? 1 : 0));
  // the name of the ceiling steps aside while the chart reaches lower, since the gaps then climb close under it
  const wings = hold("wings", () => (step === 5 ? 0 : 1));
  // the numbers of time leave before the digits come, and come back only once the digits have left the same row
  const ticks = hold("ticks", (a) => (step === 6 ? 1 - ramp(a, TICKS_OUT[0], TICKS_OUT[1]) : entry.from === 6 ? ramp(a, TICKS_BACK[0], TICKS_BACK[1]) : 1));
  const digits = hold("digits", (a) => (step === 6 ? ramp(a, DIGITS_IN[0], DIGITS_IN[1]) : 0));
  // the powers of ten named at the foot of the chart when it reaches lower, each at its own height, each shown while the chart heads for it
  const lows = LOWS.map((g) => hold(`low ${g}`, () => (loTarget === g ? 1 : 0)) * ramp(g - lo, -LOW_IN, 0));
  const loLabel = Math.max(...lows);
  for (const key of ["inset caption", "inset label"]) seen(key, inset.r > 0.01 ? 1 : 0);

  return { step, age, back, fade, tau, from, rho: swap.rho, live, strongIn, old, pLine, pHead, qLine, qHead, axes, rollAlpha, rollSize, lay, layer, space, inset, grow, lo, steady, brace, k, tau2, second, wings, ticks, digits, loLabel, lows };
}

/** the round part of the space of states the drawing in three dimensions fills at every angle: it is fitted to the sphere around its paths */
function ballOf(space: Box): { pts: Point[]; r: number } {
  return { pts: [[(space.x0 + space.x1) / 2, (space.y0 + space.y1) / 2]], r: Math.min(space.x1 - space.x0, space.y1 - space.y0) / 2 };
}

// a number for each set of paths drawn in three dimensions, so the drawing is rebuilt whenever the set changes
const ids = new WeakMap<Path, number>();
const versions = new Map<string, number>();
const made = { paths: 0 };
function versionOf(list: Path[]): number {
  const key = list
    .map((p) => {
      const known = ids.get(p);
      if (known !== undefined) return known;
      made.paths += 1;
      ids.set(p, made.paths);
      return made.paths;
    })
    .join(" ");
  const known = versions.get(key);
  if (known !== undefined) return known;
  versions.set(key, versions.size + 1);
  return versions.size;
}

/** what the drawing in three dimensions shows at this moment: the same held values the canvas draws with */
export function orbitOf(_data: Data, fade: Fade, set: Set, t: number, playing?: boolean): Orbit {
  const now = nowOf(fade, set, t, playing);
  // while the paths of a lower heating fade where they stand, they are drawn; those of strong heating come in after them
  const left = now.old > 0.01;
  const fromIdx = Math.max(0, Math.min(COUNT - 2, Math.round((left ? 0 : now.from) / DT)));
  const tauIdx = Math.max(fromIdx, Math.min(COUNT - 1, Math.round((left ? leave.tau : now.tau) / DT)));
  const space = now.fade.space;
  const live = (left ? now.old : now.live * clamp01(2 * now.strongIn - 1)) * space;
  const rho = left ? leave.rho : now.rho;
  // drawn in this order, each over the one before: the axes, the first path, the second
  const paths = [...AXES, pathOf(rho, 0), pathOf(rho, GAP)];
  const box = now.space;
  return {
    paths,
    colours: [MUTED, MUTED, MUTED, ONE, TWO],
    reveal: (tauIdx + 1.5) / COUNT,
    from: (fromIdx + 0.5) / COUNT,
    lineAlpha: [now.axes * space, now.axes * space, now.axes * space, now.pLine * live, now.qLine * live],
    headAlpha: [0, 0, 0, now.pHead * live, now.qHead * live],
    version: versionOf(paths),
    port: portOf(box),
  };
}

/** a box of the stage as shares of the whole picture, which centres the stage and may reach past it: left, top, width, height */
function portOf(box: Box): [number, number, number, number] {
  const unit = Math.min(room.w / STAGE_W, room.h / STAGE_H);
  const left = (room.w - STAGE_W * unit) / 2;
  const foot = (room.h - STAGE_H * unit) / 2;
  return [(left + box.x0 * unit) / room.w, (room.h - foot - box.y1 * unit) / room.h, ((box.x1 - box.x0) * unit) / room.w, ((box.y1 - box.y0) * unit) / room.h];
}

function drawArrow(pen: Pen, st: Stage, from: Point, dir: Point, len: number, colour: string, weight = THIN) {
  if (Math.abs(len) < 0.05) return;
  const r = Math.hypot(dir[0], dir[1]) || 1;
  const d: Point = [(dir[0] / r) * Math.sign(len), (dir[1] / r) * Math.sign(len)];
  const tip: Point = [from[0] + d[0] * Math.abs(len), from[1] + d[1] * Math.abs(len)];
  const angle = Math.atan2(d[1], d[0]);
  const head = Math.min(HEAD, Math.abs(len) / 2);
  sLine(pen, st, [from, tip], colour, weight);
  for (const side of [-1, 1]) {
    const a = angle + Math.PI + side * HEAD_ANGLE;
    sLine(pen, st, [tip, [tip[0] + Math.cos(a) * head, tip[1] + Math.sin(a) * head]], colour, weight);
  }
}

/** the layer of fluid seen from the side: heated along the bottom, cooled along the top, and the roll inside it turning */
function drawRoll(pen: Pen, st: Stage, layer: Box, size: number, alpha: number, angle: number, spin: number) {
  if (size * alpha < 0.01) return;
  const cx = (layer.x0 + layer.x1) / 2;
  const cy = (layer.y0 + layer.y1) / 2;
  const hw = ((layer.x1 - layer.x0) / 2) * size;
  const hh = ((layer.y1 - layer.y0) / 2) * size;
  const r = ROLL_R * size;
  withAlpha(pen, alpha, () => {
    sFrame(pen, st, cx - hw, cy - hh, cx + hw, cy + hh, MUTED, THIN);
    sLine(pen, st, [[cx - hw, cy - hh], [cx + hw, cy - hh]], TWO, HOT);
    sLine(pen, st, [[cx - hw, cy + hh], [cx + hw, cy + hh]], SKY, COOL);
    sRing(pen, st, cx, cy, r, INK, THIN);
    for (let k = 0; k < SPOKES; k += 1) {
      const a = angle + (k * 2 * Math.PI) / SPOKES;
      sLine(pen, st, [[cx, cy], [cx + Math.cos(a) * r * SPOKE, cy + Math.sin(a) * r * SPOKE]], MUTED, THIN);
    }
    // the way the roll turns: warm fluid up one side, cool fluid down the other
    const len = ARROW_LEN * size * spin;
    drawArrow(pen, st, [cx + r, cy - (len / 2)], [0, 1], len, INK, CURVE);
    drawArrow(pen, st, [cx - r, cy + (len / 2)], [0, -1], len, INK, CURVE);
  });
}

export function draw(pen: Pen, _data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  Object.assign(room, { w: pen.width, h: pen.height, ext: Math.max(0, (pen.height / st.unit - STAGE_H) / 2) });
  const now = nowOf(fade, set, t, playing);
  const { tau, lo } = now;
  const { graph } = now.lay;
  const { layer } = now;
  const tf = tenfoldShown();
  const measured = tenfoldOf();
  const sp = spaceOf(st);
  const tall = roomOf(pen, st, "0", SIZE).h;
  // every line, point and box drawn, by name, and the labels with the names of the lines they stand next to: a label
  // keeps clear of every other line, so it gives way to one that comes near it
  const lines: Seen[] = [];
  const asked: Asked[] = [];
  const say = (s: string, spot: Spot, alpha: number, colour: string, skip: string[] = []) => asked.push({ s, spot, alpha, colour, skip });
  const dot = (p: Point, px: number): Mark => ({ pts: [p], r: px / st.unit });
  // a label centred over the chart, moved only as far as it must to keep a clear space from the names left of the
  // chart and to stay on the stage
  const overChart = (s: string, x: number) => {
    const w = roomOf(pen, st, s, SIZE).w / 2 + sp.pad;
    return Math.max(Math.min(x, STAGE_W - w - sp.gap), now.lay.graph.x0 + fit(st, CLEAR, CLEAR_PX) + w);
  };

  // the drawing in three dimensions under the canvas, fitted to the round part of its space
  lines.push({ key: "space", m: ballOf(now.space), a: now.fade.space });

  // the roll, turned by the first number of the path, its speed; a change of heating keeps the angle it had, and the
  // way it turns crosses from the paths left to the paths that take over
  const cum = cumOf(now.rho);
  const raw = ROLL_K * logAt(cum, tau);
  if (roll.rho !== now.rho) Object.assign(roll, { raw, rho: now.rho });
  roll.angle += raw - roll.raw;
  roll.raw = raw;
  const spinOf = (rho: number, at: number) => Math.max(-1, Math.min(1, pathOf(rho, 0).xs[Math.max(0, Math.min(COUNT - 1, Math.round(at / DT))) * 3] / X_FULL));
  drawRoll(pen, st, layer, now.rollSize, now.rollAlpha, roll.angle, lerp(spinOf(now.rho, tau) * now.live, spinOf(leave.rho, leave.tau), now.old));
  const lx = ((layer.x1 - layer.x0) / 2) * now.rollSize;
  const ly = ((layer.y1 - layer.y0) / 2) * now.rollSize;
  const lc: Point = [(layer.x0 + layer.x1) / 2, (layer.y0 + layer.y1) / 2];
  const bottom = lc[1] - ly - half(st, HOT);
  lines.push({ key: "roll", m: { box: { x0: lc[0] - lx, y0: bottom, x1: lc[0] + lx, y1: lc[1] + ly + half(st, COOL) } }, a: now.rollAlpha * now.rollSize });
  say(L("Heated from below"), { x: lc[0], y: under(bottom, tall, sp), align: "center" }, now.rollAlpha * now.rollSize, MUTED, ["roll"]);

  // the close view of the two starts
  const { inset } = now;
  if (inset.r > 0.01) {
    const r = INSET_R * inset.r;
    const sep = INSET_SEP * inset.sep * inset.r;
    withAlpha(pen, now.fade.space, () => {
      sFrame(pen, st, inset.x - r, inset.y - r, inset.x + r, inset.y + r, MUTED, THIN);
      // the distance between the two starts, drawn between them, then the two points over its ends
      const dot = (POINT * inset.r) / st.unit;
      if (sep > dot * 2) {
        sLine(pen, st, [[inset.x - sep + dot, inset.y], [inset.x + sep - dot, inset.y]], INK, THIN);
        for (const side of [-1, 1]) sLine(pen, st, [[inset.x + side * (sep - dot), inset.y - BRACE_TICK], [inset.x + side * (sep - dot), inset.y + BRACE_TICK]], INK, THIN);
      }
      sDot(pen, st, inset.x - sep, inset.y, POINT * inset.r, ONE);
      withAlpha(pen, now.qHead, () => sDot(pen, st, inset.x + sep, inset.y, POINT * inset.r, TWO));
    });
    lines.push({ key: "inset", m: { box: { x0: inset.x - r, y0: inset.y - r, x1: inset.x + r, y1: inset.y + r } }, a: inset.r * now.fade.space });
    say(L("Seen up close"), { x: inset.x, y: over(inset.y + r, tall, sp), align: "center" }, inset.caption * now.fade.space, MUTED, ["inset"]);
    say(GAP.toFixed(8), { x: inset.x, y: under(inset.y - r, tall, sp), align: "center" }, inset.label * now.fade.space, INK, ["inset"]);
  }

  // the chart of the gap, on a scale of powers of ten
  const grow = now.grow;
  const gx = (tt: number) => graph.x0 + (tt / T_MAX) * (graph.x1 - graph.x0);
  const gy = (g: number) => graph.y0 + ((g - lo) / (HI - lo)) * (graph.y1 - graph.y0);
  const reach = grow * T_MAX;
  const curveOf = (logs: (tt: number) => number, upTo: number): Point[] => {
    const pts: Point[] = [];
    const end = Math.min(upTo, reach);
    for (let tt = 0; tt < end; tt += SAMPLE) {
      const g = Math.min(logs(tt), CEIL);
      pts.push(g >= lo ? [gx(tt), gy(g)] : [NaN, NaN]);
    }
    const g = Math.min(logs(end), CEIL);
    if (end > 0 && g >= lo) pts.push([gx(end), gy(g)]);
    return pts;
  };
  if (grow > 0.01) {
    const mainLogs = logsOf(now.rho, GAP);
    // the share of the paths drawn now: those of strong heating come in on the last step while the paths left fade
    const shown = now.live * now.strongIn;
    const xAxis: Point[] = [[graph.x0, graph.y0], [lerp(graph.x0, graph.x1, grow), graph.y0]];
    const yAxis: Point[] = [[graph.x0, graph.y0], [graph.x0, lerp(graph.y0, graph.y1, grow)]];
    // the size of the wings: the gap can grow no larger
    const ceiling: Point[] = [[graph.x0, gy(CEIL)], [lerp(graph.x0, graph.x1, grow), gy(CEIL)]];
    withAlpha(pen, grow, () => {
      for (const l of [xAxis, yAxis, ceiling]) sLine(pen, st, l, MUTED, THIN);
    });
    lines.push({ key: "x axis", m: { pts: xAxis, r: 0 }, a: grow }, { key: "y axis", m: { pts: yAxis, r: 0 }, a: grow }, { key: "ceiling", m: { pts: ceiling, r: 0 }, a: grow });
    // the height the name of the ceiling stands at, over it, and the clear space a label keeps
    const wingsY = over(gy(CEIL), tall, sp);
    const clear = fit(st, CLEAR, CLEAR_PX);

    // the straight climb at the measured rate, and a mark at each tenfold growth as the gap passes it; both follow the
    // time of the paths, so they leave and grow again with the paths when the heating changes
    const g0 = Math.log10(GAP);
    const tEnd = Math.min(tau, reach, (CEIL - g0) * measured);
    const climbing = now.steady * grow * shown;
    if (climbing > 0.01 && tEnd > 0) {
      const line: Point[] = [[gx(0), gy(g0)], [gx(tEnd), gy(g0 + tEnd / measured)]];
      withAlpha(pen, climbing, () => {
        pen.ctx.setLineDash(DASH);
        sLine(pen, st, line, MUTED, THIN);
        pen.ctx.setLineDash([]);
        for (let s = 1; s <= stepsUp(); s += 1) {
          const ts = s * measured;
          const r = clamp01((tau - ts) / MARK_GROW);
          if (r > 0.01 && ts <= reach) {
            sDot(pen, st, gx(ts), gy(g0 + s), DOT * r, INK);
            lines.push({ key: "dots", m: dot([gx(ts), gy(g0 + s)], DOT * r), a: climbing });
          }
        }
      });
      lines.push({ key: "steady", m: { pts: line, r: 0 }, a: climbing });
    }

    // the gap itself, and the point of it now; the gap of the paths left fades where it stands
    const gapOf = (logs: Float64Array, upTo: number, alpha: number) => {
      const main = curveOf((tt) => logAt(logs, tt), upTo);
      withAlpha(pen, alpha, () => sLine(pen, st, main, TWO, CURVE));
      lines.push({ key: "curve", m: { pts: main.filter((p) => Number.isFinite(p[0])), r: half(st, CURVE) }, a: alpha });
      const gNow = Math.min(logAt(logs, upTo), CEIL);
      if (gNow >= lo && upTo <= reach && upTo > 0) {
        withAlpha(pen, alpha, () => sDot(pen, st, gx(upTo), gy(gNow), POINT, TWO));
        lines.push({ key: "now", m: dot([gx(upTo), gy(gNow)], POINT), a: alpha });
      }
    };
    if (now.old > 0.01) gapOf(logsOf(leave.rho, GAP), leave.tau, grow * now.old);
    gapOf(mainLogs, tau, grow * shown);

    // the second gap, from a smaller start, and how much later it reaches the size of the wings
    if (now.second > 0.01) {
      const k0 = Math.floor(now.k);
      const k1 = Math.min(SMALLER[1], k0 + 1);
      const mix = now.k - k0;
      const a = logsOf(STRONG, GAP / 10 ** k0);
      const b = logsOf(STRONG, GAP / 10 ** k1);
      const curve = curveOf((tt) => lerp(logAt(a, tt), logAt(b, tt), mix), now.tau2);
      const g1 = g0 - now.k;
      const t1 = Math.min(now.tau2, reach, (CEIL - g1) * measured);
      // the straight climb starts where it enters the chart, as the chart's foot can be above its start
      const t0 = Math.min(t1, Math.max(0, (lo - g1) * measured));
      const line: Point[] = [[gx(t0), gy(g1 + t0 / measured)], [gx(t1), gy(g1 + t1 / measured)]];
      withAlpha(pen, now.second * grow, () => {
        sLine(pen, st, curve, SKY, CURVE);
        pen.ctx.setLineDash(DASH);
        sLine(pen, st, line, MUTED, THIN);
        pen.ctx.setLineDash([]);
      });
      lines.push({ key: "second", m: { pts: curve.filter((p) => Number.isFinite(p[0])), r: half(st, CURVE) }, a: now.second * grow }, { key: "second line", m: { pts: line, r: 0 }, a: now.second * grow });
      const from = stepsUp() * tf;
      const to = (stepsUp() + now.k) * tf;
      const shift = now.second * grow * ramp(now.tau2, to - 1, to);
      const y = gy(CEIL) + BRACE_UP;
      withAlpha(pen, shift, () => drawArrow(pen, st, [gx(from), y], [1, 0], gx(to) - gx(from), INK));
      lines.push({ key: "arrow", m: { pts: [[gx(from), y], [gx(to), y]], r: HEAD }, a: shift });
      // the label stands over the arrow; the gaps below it never rise above the size of the wings
      // the label names the steps the arrow shows, so it changes as the arrow passes halfway
      const added = Math.round(now.k);
      const s = L("×10 steps added: {{k}} (+{{d}})", { k: added, d: tenth(added * tf) });
      say(s, { x: overChart(s, (gx(from) + gx(to)) / 2), y: over(y, tall, sp), align: "center" }, shift, INK, ["arrow", ...UNDER_CEILING]);
    }

    // the brace of the split step: so many tenfold steps from the start to the size of the wings
    if (now.brace > 0.01) {
      const y = Math.max(gy(CEIL) + BRACE_UP, wingsY + tall / 2 + sp.pad + clear + BRACE_TICK);
      const end = gx(stepsUp() * tf);
      const brace: Point[] = [[gx(0), y - BRACE_TICK], [gx(0), y], [end, y], [end, y - BRACE_TICK]];
      withAlpha(pen, now.brace * grow * shown, () => sLine(pen, st, brace, INK, THIN));
      lines.push({ key: "brace", m: { pts: brace, r: 0 }, a: now.brace * grow * shown });
      const s = L("{{n}} tenfold steps of {{t}} = {{h}} ≈ {{r}}", { n: stepsUp(), t: tf.toFixed(1), h: tenth(stepsUp() * tf), r: forecast() });
      say(s, { x: overChart(s, (gx(0) + end) / 2), y: over(y, tall, sp), align: "center" }, now.brace * grow * shown, INK, ["brace", ...UNDER_CEILING]);
    }

    // the scale of the meaning step: how many digits of the start are measured, and how far the forecast reaches
    if (now.digits > 0.01) {
      withAlpha(pen, now.digits * grow, () => {
        pen.ctx.setLineDash(DOTS);
        for (const n of DIGITS) {
          const l: Point[] = [[gx((n + 1) * tf), graph.y0], [gx((n + 1) * tf), gy(CEIL)]];
          sLine(pen, st, l, MUTED, THIN);
          lines.push({ key: "digits", m: { pts: l, r: 0 }, a: now.digits * grow });
        }
        pen.ctx.setLineDash([]);
      });
    }

    // the names and numbers of the chart, each beside the line it names; the gaps never reach left of the time axis
    const below = under(graph.y0, tall, sp);
    for (const tt of TIME_TICKS) say(String(tt), { x: gx(tt), y: below, align: "center" }, grow * now.ticks, MUTED, AT_FOOT);
    say(L("Time"), { x: graph.x1, y: below, align: "right" }, grow * now.ticks, MUTED, AT_FOOT);
    for (const n of DIGITS) say(String(n), { x: gx((n + 1) * tf), y: below, align: "center" }, grow * now.digits, INK, [...AT_FOOT, "digits"]);
    // the name of the scale stands a clear space right of the lowest power of ten, which sits at the corner beside it
    say(L("Digits measured"), { x: graph.x0 + 2 * sp.gap + fit(st, CLEAR, CLEAR_PX), y: below, align: "left" }, grow * now.digits, INK, AT_FOOT);
    const left = graph.x0 - sp.gap - sp.pad;
    say(L("The gap"), { x: left, y: gy(CEIL), align: "right" }, grow, MUTED, ["y axis", "ceiling", "brace"]);
    for (const g of Y_TICKS) say(power(g), { x: left, y: gy(g), align: "right" }, grow * (g === LO ? 1 - now.loLabel : 1), MUTED, AT_AXIS);
    LOWS.forEach((g, i) => say(power(g), { x: left, y: gy(g), align: "right" }, grow * now.lows[i], MUTED, AT_AXIS));
    // the name of the ceiling stands over its left end, on the side the gaps never reach; the brace stands over it
    say(L("Size of the wings"), { x: graph.x0 + sp.pad + clear, y: wingsY, align: "left" }, grow * now.wings, MUTED, ["ceiling"]);
  }

  drawLabels(pen, st, asked.map((l): Label => ({ s: l.s, spot: l.spot, alpha: l.alpha, colour: l.colour, marks: lines.filter((m) => !l.skip.includes(m.key)) })));
}

const SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** a power of ten as it is written: 10⁻⁸ */
function power(g: number): string {
  const digits = String(Math.abs(g)).split("").map((d) => SUPER[Number(d)]).join("");
  return `10${g < 0 ? "⁻" : ""}${digits}`;
}
