import { integrate, lorenz } from "@/systems/flow";
import type { Path } from "@/systems/flow";

/**
 * the maths of the Lorenz story: the page's own paths, the gap between two starts, how fast it grows, the digits the
 * two states still share, the wing each is on and how the roll of the layer turns. every result is worked out once
 */
export const STRONG = 28;
export const MEDIUM = 20;
export const WEAK = 5;
/** the heatings the reader can choose, weakest first */
export const HEATS = [WEAK, MEDIUM, STRONG];

const SIGMA = 10;
const BETA = 8 / 3;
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
// the roll turns by this much of the first number summed over time, and shows its full speed at this value of it
const ROLL_K = 0.3;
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

const cums = new Map<number, Float64Array>();
/** how far the roll has turned up to each sample: the first number, its speed, summed over time */
function cumOf(rho: number): Float64Array {
  const known = cums.get(rho);
  if (known) return known;
  const xs = pathOf(rho, 0).xs;
  const out = new Float64Array(SAMPLES);
  for (let i = 1; i < SAMPLES; i += 1) out[i] = out[i - 1] + xs[(i - 1) * EVERY * 3] * SAMPLE;
  cums.set(rho, out);
  return out;
}
/** the angle of the roll at a time */
export const rollAt = (rho: number, tau: number) => ROLL_K * sampleAt(cumOf(rho), tau);
/** how fast and which way the roll turns at a time, from -1 to 1 */
export const spinAt = (rho: number, tau: number) => Math.max(-1, Math.min(1, xAt(rho, 0, tau) / X_FULL));

/** the heating nearest to a value of rho among the ones the reader can choose */
export const heatNear = (rho: number) => HEATS.reduce((best, h) => (Math.abs(h - rho) < Math.abs(best - rho) ? h : best), HEATS[0]);
