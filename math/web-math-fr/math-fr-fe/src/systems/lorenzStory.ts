import { integrate, lorenz } from "@/systems/flow";
import type { Path } from "@/systems/flow";

/**
 * the maths of the Lorenz story: the page's own paths, the gap between two starts, how fast it grows, the digits the
 * two states still share, the wing each is on and how the roll of the layer turns. every result is worked out once
 */
export const STRONG = 28;
export const MEDIUM = 20;
// below 1 the fluid stays still: the first number falls to 0
export const WEAK = 0.5;
/** the heatings the reader can choose, weakest first */
export const HEATS = [WEAK, MEDIUM, STRONG];

/** the two fixed numbers of the rule that the heating does not change: the fluid's and the layer's */
export const SIGMA = 10;
export const BETA = 8 / 3;
export const DT = 0.004;
// the steps the page throws away before it draws, so the story starts where the page does
const DISCARD = 4000;
const START = [1, 1, 1];
/** the second start differs from the first by this much in the first number */
export const GAP = 1e-8;
// the gap counts as the size of the wings at 10: the power of ten of that
const CEIL = 1;
export const TAU_MAX = 45;
export const COUNT = Math.round(TAU_MAX / DT);
// one sample of the gap every this many steps
const EVERY = 10;
export const SAMPLE = DT * EVERY;
const SAMPLES = Math.floor((COUNT - 1) / EVERY) + 1;
const LOG_FLOOR = 1e-18;
// the digits shared are those left of the first digit in which the two numbers can differ: a gap of 1e-8 leaves 8, a
// gap of 1e-7 leaves 7. a gap a little over a power of ten counts as that power, whatever the rounding of the second start
const DIGIT_SLACK = 1e-3;
const digitsLeft = (log: number) => Math.floor(-log + 1 - DIGIT_SLACK);
// the roll turns by this much of the first number summed over time, and shows its full speed at this value of it.
// with 1 a turn of the roll is one loop of the path round a wing
const ROLL_K = 1;
const TURN = 2 * Math.PI;
const X_FULL = 12;
// a change of wing counts as parted once the two stay on different wings for this long, in units of time
const PARTED_FOR = 0.5;
const DECIMALS = 10;

const fieldOf = (rho: number) => lorenz(SIGMA, rho, BETA);
/** the number of equations of the rule */
export const EQUATIONS = fieldOf(STRONG)(START, 0).length;

const starts = new Map<number, number[]>();
/** the page's first state: the start (1, 1, 1) run for the steps the page throws away, at the strong heating */
function startOf(): number[] {
  const known = starts.get(STRONG);
  if (known) return known;
  const s = Array.from(integrate(fieldOf(STRONG), START, DT, 1, "rk4", DISCARD).xs);
  starts.set(STRONG, s);
  return s;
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

const gaps = new Map<number, Float64Array>();
/** the power of ten of the distance between the two paths, one sample every few steps */
export function logsOf(rho: number): Float64Array {
  const known = gaps.get(rho);
  if (known) return known;
  const a = pathOf(rho, 0).xs;
  const b = pathOf(rho, GAP).xs;
  const out = new Float64Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i += 1) {
    const k = i * EVERY * 3;
    out[i] = Math.log10(Math.max(Math.hypot(b[k] - a[k], b[k + 1] - a[k + 1], b[k + 2] - a[k + 2]), LOG_FLOOR));
  }
  gaps.set(rho, out);
  return out;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** a sampled series at a time, between its samples */
export function sampleAt(series: Float64Array, tau: number): number {
  const k = Math.max(0, Math.min(series.length - 1, tau / SAMPLE));
  const i = Math.min(series.length - 2, Math.floor(k));
  return mix(series[i], series[i + 1], k - i);
}

const climbs = new Map<number, number>();
/**
 * the time the gap takes to grow tenfold: the slope of its power of ten against time, fitted by least squares over
 * the climb from the start until the gap reaches the size of the wings
 */
export function tenfoldOf(): number {
  const known = climbs.get(STRONG);
  if (known) return known;
  const logs = logsOf(STRONG);
  const n = logs.findIndex((v) => v >= CEIL - 1);
  const used = Array.from(logs.slice(0, n < 0 ? logs.length : n));
  const xs = used.map((_, i) => i * SAMPLE);
  const mx = xs.reduce((a, b) => a + b, 0) / used.length;
  const my = used.reduce((a, b) => a + b, 0) / used.length;
  const top = xs.reduce((s, x, i) => s + (x - mx) * (used[i] - my), 0);
  const bottom = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const found = bottom / top;
  climbs.set(STRONG, found);
  return found;
}
/** the tenfold time as the story says it, to a tenth */
export const tenfoldShown = () => Number(tenfoldOf().toFixed(1));
/** how many tenfold steps take the gap from the start to the size of the wings */
export const stepsUp = () => Math.round(CEIL - Math.log10(GAP));
/** the forecast to the size of the wings as the story says it, to a whole unit */
export const forecastShown = () => Math.round(stepsUp() * tenfoldShown());
/** how long a forecast lasts when the start is measured to this many digits: one tenfold step a digit, and one more for the first */
export const forecastOf = (digits: number) => (digits + 1) * tenfoldShown();

/** the number of the digits the first numbers of the two states still share, at a time */
export function sharedAt(rho: number, tau: number): number {
  return Math.max(0, digitsLeft(sampleAt(logsOf(rho), tau)));
}

/** the digits of the first start measured, which is the digits the two starts share at time 0 */
export const startDigits = () => sharedAt(STRONG, 0);

/** the times at which one more digit has been lost, first to last, from the digits the start shares down to none */
export function lossTimes(rho: number): number[] {
  const logs = logsOf(rho);
  const out: number[] = [];
  for (let k = startDigits() - 1; k >= 0; k -= 1) {
    const i = logs.findIndex((v) => digitsLeft(v) <= k);
    if (i < 0) break;
    out.push(i * SAMPLE);
  }
  return out;
}

/** the tenfold steps the gap has made since the start, at a time: one for each digit lost */
export const stepsMade = (rho: number, tau: number) => Math.max(0, startDigits() - sharedAt(rho, tau));

/** the gap between the two starts at a time, as the power of ten nearest below it, written out: 0.00000001, then 0.0000001 */
export function gapWritten(rho: number, tau: number): string {
  const power = Math.floor(sampleAt(logsOf(rho), tau) + DIGIT_SLACK);
  return power >= 0 ? String(10 ** power) : `0.${"0".repeat(-power - 1)}1`;
}

/** the first number of a path at a time */
export function xAt(rho: number, gap: number, tau: number): number {
  const xs = pathOf(rho, gap).xs;
  const i = Math.max(0, Math.min(COUNT - 1, Math.round(tau / DT)));
  return xs[i * 3];
}

/** a first number written with its digits split into the part still shared and the rest */
export function splitShared(x: number, shared: number): [string, string] {
  const text = x.toFixed(DECIMALS);
  let seen = 0;
  let cut = text.length;
  for (let i = 0; i < text.length; i += 1) {
    if (/\d/.test(text[i])) {
      if (seen === shared) {
        cut = i;
        break;
      }
      seen += 1;
    }
  }
  return [text.slice(0, cut), text.slice(cut)];
}

const signs = new Map<string, Int8Array>();
/** the wing of a path at each sample: 1 where its first number is above 0, else -1 */
export function wingsOf(rho: number, gap: number): Int8Array {
  const key = `${rho} ${gap}`;
  const known = signs.get(key);
  if (known) return known;
  const xs = pathOf(rho, gap).xs;
  const out = new Int8Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i += 1) out[i] = xs[i * EVERY * 3] > 0 ? 1 : -1;
  signs.set(key, out);
  return out;
}

/** the time the two paths first stay on different wings for a while */
export function partedAt(rho: number): number {
  const a = wingsOf(rho, 0);
  const b = wingsOf(rho, GAP);
  const need = Math.round(PARTED_FOR / SAMPLE);
  for (let i = 0; i + need < SAMPLES; i += 1) {
    let all = true;
    for (let k = 0; k < need && all; k += 1) all = a[i + k] !== b[i + k];
    if (all) return i * SAMPLE;
  }
  return NaN;
}

const rounds = new Map<number, { at: number; right: boolean }[]>();
/**
 * each turn of the first path round a wing: the sample at which it starts (the bottom of the turn, where the third
 * number is lowest, or the start of the path for the turn under way there) and the wing it is on (the sign of the
 * first number at its top, where the third number peaks), so the turn under way is always counted
 */
function roundsOf(rho: number): { at: number; right: boolean }[] {
  const known = rounds.get(rho);
  if (known) return known;
  const xs = pathOf(rho, 0).xs;
  const out: { at: number; right: boolean }[] = [];
  let low = 0;
  for (let i = EVERY; i + EVERY < COUNT; i += EVERY) {
    const z = xs[i * 3 + 2];
    const before = xs[(i - EVERY) * 3 + 2];
    const next = xs[(i + EVERY) * 3 + 2];
    if (z < before && z <= next) low = i / EVERY;
    if (z > before && z >= next) out.push({ at: low, right: xs[i * 3] > 0 });
  }
  rounds.set(rho, out);
  return out;
}
const WINGS_SHOWN = 4;
/** the turns made up to a time, grouped by wing in the order they came: how many turns on each wing before it crossed */
export function wingsUpTo(tau: number): string {
  const upTo = tau / SAMPLE;
  const runs: { right: boolean; n: number }[] = [];
  for (const r of roundsOf(STRONG)) {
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
/** how far the roll has turned up to each sample: the first number, its speed, summed over time; with `whole` its size, so reversals count too */
function cumOf(rho: number, gap: number, whole: boolean): Float64Array {
  const key = `${rho} ${gap} ${whole}`;
  const known = cums.get(key);
  if (known) return known;
  const xs = pathOf(rho, gap).xs;
  const out = new Float64Array(SAMPLES);
  for (let i = 1; i < SAMPLES; i += 1) {
    const x = xs[(i - 1) * EVERY * 3];
    out[i] = out[i - 1] + (whole ? Math.abs(x) : x) * SAMPLE;
  }
  cums.set(key, out);
  return out;
}
/** the turns of the roll at a time, counted with sign: a reversal turns it back */
export const rollAt = (rho: number, tau: number, gap = 0) => (ROLL_K * sampleAt(cumOf(rho, gap, false), tau)) / TURN;
/** the turns the roll has made in all, either way, up to a time */
export const rolledAt = (tau: number, gap = 0) => (ROLL_K * sampleAt(cumOf(STRONG, gap, true), tau)) / TURN;
/** how fast and which way the roll turns at a time, from -1 to 1 */
export const spinAt = (rho: number, tau: number, gap = 0) => Math.max(-1, Math.min(1, xAt(rho, gap, tau) / X_FULL));

/** the turns of the roll in a unit of time, over the whole path */
export const turnsPerTime = () => rolledAt(TAU_MAX - SAMPLE) / (TAU_MAX - SAMPLE);
/** the turns of the roll in the time a difference takes to grow tenfold, as the story says it, to a whole turn */
export const tenfoldTurns = () => Math.round(turnsPerTime() * tenfoldShown());
/** the turns of the roll in the time to the size of the wings, to a whole turn */
export const forecastTurns = () => Math.round(turnsPerTime() * forecastShown());
/** the turns of the roll that a number of digits measured gives, and the turns the three more digits of the page's scale add */
export const turnsOf = (digits: number) => turnsPerTime() * forecastOf(digits);

// the weather on the paper strip: the first number of a path, as it is printed, and how long the strip is
export const PAPER_SPAN = 24;
/** the time of the old printout the numbers were typed in from */
export const PAPER_FROM = 8;
// the first number is the weather, and a weather unit is this many of its units
const WEATHER_UNIT = 20;
// the machine kept 0.506127 and printed 0.506
const ROUNDED_AWAY = 0.000127;
export const ROUNDED_GAP = ROUNDED_AWAY * WEATHER_UNIT;
// the two weathers are parted when their first numbers differ by this much
const PARTED_BY = 4;
export const WEATHER_TOP = 22;

const weather = new Map<string, Float64Array>();
/** the weather of the first run and of the run typed in from the middle of the printout, a first number every sample; the second has the first's values before its start */
export function weatherOf(): { first: Float64Array; second: Float64Array } {
  const known = weather.get("first");
  const other = weather.get("second");
  if (known && other) return { first: known, second: other };
  const first = new Float64Array(Math.round(PAPER_SPAN / SAMPLE) + 1);
  const xs = pathOf(STRONG, 0).xs;
  for (let i = 0; i < first.length; i += 1) first[i] = xs[i * EVERY * 3];
  const at = Math.round(PAPER_FROM / DT) * 3;
  const run = integrate(fieldOf(STRONG), [xs[at] + ROUNDED_GAP, xs[at + 1], xs[at + 2]], DT, Math.round((PAPER_SPAN - PAPER_FROM) / DT) + 1, "rk4");
  const second = Float64Array.from(first);
  const from = Math.round(PAPER_FROM / SAMPLE);
  for (let i = from; i < second.length; i += 1) second[i] = run.xs[(i - from) * EVERY * 3];
  weather.set("first", first);
  weather.set("second", second);
  return { first, second };
}
/** the time the two weathers part: the first sample after the typed-in start where they differ by a wing's width */
export function weatherPartedAt(): number {
  const { first, second } = weatherOf();
  const from = Math.round(PAPER_FROM / SAMPLE);
  const found = first.findIndex((v, i) => i > from && Math.abs(v - second[i]) > PARTED_BY);
  return found < 0 ? PAPER_SPAN : found * SAMPLE;
}

/** the heating nearest to a value of rho among the ones the reader can choose */
export const heatNear = (rho: number) => HEATS.reduce((best, h) => (Math.abs(h - rho) < Math.abs(best - rho) ? h : best), HEATS[0]);

// the space of states as the page draws it in three dimensions: a small triad of axes in the corner nearest the eye,
// and the fixed aim of the camera, so where a point lands on the stage can be worked out. the camera looks along the
// third number with a little lift, so the two wings stand side by side, the one of the positive first number on the right
export const LOOK = { azimuth: 1.65, elevation: 0.25 };
const FOV = 42;
const SHARE_LEAST = 0.001;
const DIMENSIONS = [0, 1, 2];
// the triad of the strong heating starts at this corner of the box its path fills, and each axis is this long; the
// triad of another heating is made from the box of its own path
const TRIAD = { corner: [-18, -24, 45], long: 16 };
const TRIAD_PAD = 0.2;
const TRIAD_LONG = 0.5;
const SPAN_LEAST = 1e-6;

type Vec = number[];
type Triad = { corner: Vec; reach: Vec };
const triads = new Map<number, Triad>();
/** where the three axes of a heating start and end: from the corner, each to its own reach */
function triadOf(rho: number): Triad {
  const known = triads.get(rho);
  if (known) return known;
  const { corner: c, long } = TRIAD;
  let made: Triad = { corner: c, reach: [c[0] + long, c[1] + long, c[2] - long] };
  if (rho !== STRONG) {
    const lo = DIMENSIONS.map(() => Infinity);
    const hi = DIMENSIONS.map(() => -Infinity);
    for (const p of [pathOf(rho, 0), pathOf(rho, GAP)]) {
      for (let k = 0; k < p.count; k += 1) {
        for (const d of DIMENSIONS) {
          lo[d] = Math.min(lo[d], p.xs[k * 3 + d]);
          hi[d] = Math.max(hi[d], p.xs[k * 3 + d]);
        }
      }
    }
    const span = Math.max(SPAN_LEAST, ...DIMENSIONS.map((d) => hi[d] - lo[d]));
    const corner = [lo[0] - span * TRIAD_PAD, lo[1] - span * TRIAD_PAD, hi[2] + span * TRIAD_PAD];
    made = { corner, reach: [corner[0] + span * TRIAD_LONG, corner[1] + span * TRIAD_LONG, corner[2] - span * TRIAD_LONG] };
  }
  triads.set(rho, made);
  return made;
}

const axes = new Map<number, Path[]>();
/** the three axes of the space of states at a heating, each from the corner to its reach; the same paths each time */
export function axesOf(rho: number): Path[] {
  const known = axes.get(rho);
  if (known) return known;
  const { corner, reach } = triadOf(rho);
  const made = DIMENSIONS.map((k): Path => {
    const end = corner.slice();
    end[k] = reach[k];
    return { xs: new Float64Array([...corner, ...end]), dim: 3, count: 2, dt: DT };
  });
  axes.set(rho, made);
  return made;
}

/** the part of the stage a picture in three dimensions is drawn in */
export type Frame = { x0: number; y0: number; x1: number; y1: number };
const dot3 = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit3 = (a: Vec): Vec => a.map((v) => v / Math.hypot(a[0], a[1], a[2]));

const framings = new Map<number, { centre: Vec; ball: number }>();
/** the middle of everything the picture draws at a heating and the farthest any point is from it, which is how the page fits the camera */
function framingOf(rho: number) {
  const known = framings.get(rho);
  if (known) return known;
  const all = [...axesOf(rho), pathOf(rho, 0), pathOf(rho, GAP)];
  const lo = DIMENSIONS.map(() => Infinity);
  const hi = DIMENSIONS.map(() => -Infinity);
  for (const p of all) {
    for (let k = 0; k < p.count; k += 1) {
      for (const d of DIMENSIONS) {
        lo[d] = Math.min(lo[d], p.xs[k * 3 + d]);
        hi[d] = Math.max(hi[d], p.xs[k * 3 + d]);
      }
    }
  }
  const centre = DIMENSIONS.map((d) => (lo[d] + hi[d]) / 2);
  let ball = 1e-6;
  for (const p of all) for (let k = 0; k < p.count; k += 1) ball = Math.max(ball, Math.hypot(p.xs[k * 3] - centre[0], p.xs[k * 3 + 1] - centre[1], p.xs[k * 3 + 2] - centre[2]));
  const made = { centre, ball };
  framings.set(rho, made);
  return made;
}

/** where a point of the space of states lands on the stage when the picture is drawn in a frame of it, as the page's camera sees it at a heating */
export function screenOf(point: Vec, frame: Frame, rho = STRONG): [number, number] {
  const { centre, ball } = framingOf(rho);
  const aspect = (frame.x1 - frame.x0) / (frame.y1 - frame.y0);
  const tall = ((FOV / 2) * Math.PI) / 180;
  const narrow = Math.min(tall, Math.atan(Math.tan(tall) * aspect));
  const away = ball / Math.sin(narrow);
  const { azimuth: spin, elevation: lift } = LOOK;
  const eye = [Math.cos(spin) * Math.cos(lift) * away, Math.sin(lift) * away, Math.sin(spin) * Math.cos(lift) * away];
  const up = [-Math.cos(spin) * Math.sin(lift), Math.cos(lift), -Math.sin(spin) * Math.sin(lift)];
  const back = unit3(eye);
  const right = unit3(cross3(up, back));
  const high = cross3(back, right);
  const rel = DIMENSIONS.map((d) => point[d] - centre[d] - eye[d]);
  const depth = -dot3(rel, back);
  const nx = dot3(rel, right) / depth / (Math.tan(tall) * aspect);
  const ny = dot3(rel, high) / depth / Math.tan(tall);
  return [frame.x0 + ((nx + 1) / 2) * (frame.x1 - frame.x0), frame.y0 + ((ny + 1) / 2) * (frame.y1 - frame.y0)];
}

/** where the point of a start stands on the stage at a time of its path, as the page draws it: the gap is 0 for the first start */
export function headAt(gap: number, tau: number, frame: Frame, rho = STRONG): [number, number] {
  const p = pathOf(rho, gap);
  const share = Math.max(SHARE_LEAST, Math.min(1, tau / DT / COUNT));
  const upTo = Math.max(2, Math.floor(p.count * share));
  const k = Math.min(p.count - 1, upTo - 1);
  return screenOf([p.xs[k * 3], p.xs[k * 3 + 1], p.xs[k * 3 + 2]], frame, rho);
}

// the first start's path is sampled this many steps apart to find the edges of its wings
const WING_STEP = 20;
type WingEdge = { near: number; top: number };

/**
 * where the two wings of the first start's path stand on the stage up to a time: for each, the highest it reaches and
 * the nearest it comes to the middle of the picture. the wing of the positive first number is the right one
 */
export function wingSpots(tau: number, frame: Frame, rho = STRONG): { right: WingEdge; left: WingEdge } {
  const p = pathOf(rho, 0);
  const last = Math.min(p.count - 1, Math.floor(tau / DT));
  const right: WingEdge = { near: Infinity, top: -Infinity };
  const left: WingEdge = { near: -Infinity, top: -Infinity };
  for (let k = 0; k <= last; k += WING_STEP) {
    const [x, y] = screenOf([p.xs[k * 3], p.xs[k * 3 + 1], p.xs[k * 3 + 2]], frame, rho);
    const own = p.xs[k * 3] > 0 ? right : left;
    own.top = Math.max(own.top, y);
    own.near = p.xs[k * 3] > 0 ? Math.min(own.near, x) : Math.max(own.near, x);
  }
  return { right, left };
}

/**
 * the places the names of the three axes stand at on the stage: past the end of each axis, away from the corner they
 * start from, kept this far from the edge of the frame
 */
export function axisSpots(frame: Frame, past: number, edge: number, rho = STRONG): [number, number][] {
  const { corner: start, reach } = triadOf(rho);
  const corner = screenOf(start, frame, rho);
  return DIMENSIONS.map((k) => {
    const end = start.map((v, d) => (d === k ? reach[k] : v));
    const tip = screenOf(end, frame, rho);
    const long = Math.hypot(tip[0] - corner[0], tip[1] - corner[1]) || 1;
    const x = tip[0] + ((tip[0] - corner[0]) / long) * past;
    const y = tip[1] + ((tip[1] - corner[1]) / long) * past;
    return [Math.max(frame.x0 + edge, Math.min(frame.x1 - edge, x)), Math.max(frame.y0 + edge, Math.min(frame.y1 - edge, y))];
  });
}
