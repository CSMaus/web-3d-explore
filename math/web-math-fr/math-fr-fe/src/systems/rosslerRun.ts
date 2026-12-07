import { integrate, rossler } from "@/systems/flow";
import type { Path } from "@/systems/flow";

/**
 * the runs of the Rossler rule that the rossler story shows: the path at each setting c, the throws of the chaotic
 * path, a row of neighbouring starts, and the peaks of x. the rule and its start are the page's own.
 */
export const A = 0.2;
export const B = 0.2;
export const START = [1, 1, 1];
export const DT = 0.01;
// the settings of c the story offers: one loop, two, four, and chaos
export const CS = [2.5, 3.5, 4.1, 5.7];
export const CHAOS = CS[3];
export const FIRST_C = CS[0];

// the steps thrown away before a path is kept, and the time a kept path covers
const DISCARD = 20000;
const SPAN = 120;
const LONG_SPAN = 900;
const KEY = 100;
// a peak of z higher than this is a throw
const SPIKE = 15;
// where the throws are looked at: after this many time units of the kept chaotic path
const THROWS_FROM = 0;
// the first picture shows the path from this long after one throw to this long after the next
const AFTER_FIRST = 1.5;
const AFTER_SECOND = 3;
// the row of neighbours starts this long before the second throw's peak and runs on
const ROW_LEAD = 5;
const ROW_FOLD = 1.5;
const ROW_LOOPS = 3;
const LOOP_TIME = 6;
export const ROW_N = 10;
const ROW_SPREAD = 3;
// two paths are the same height when their peaks differ by less than this
const SAME = 0.02;
const HEIGHTS_FROM = 40;
export const PAIRS = 120;
export const COORD_X = 0;
export const COORD_Z = 2;

const field = (c: number) => rossler(A, B, c);
const runs = new Map<number, Path>();

/** the path at a setting c, from the page's start, after the steps thrown away */
export function seriesOf(c: number): Path {
  const key = Math.round(c * KEY);
  const known = runs.get(key);
  if (known) return known;
  const made = integrate(field(key / KEY), START, DT, Math.round(SPAN / DT), "rk4", DISCARD);
  runs.set(key, made);
  return made;
}

/** the state of a path at a time, between its samples */
export function stateAt(p: Path, t: number): [number, number, number] {
  const k = Math.max(0, Math.min(p.count - 1, t / p.dt));
  const i = Math.min(p.count - 2, Math.floor(k));
  const w = k - i;
  return [0, 1, 2].map((d) => p.xs[i * 3 + d] * (1 - w) + p.xs[i * 3 + 3 + d] * w) as [number, number, number];
}

/** a state of the rule in the drawing's own axes: x across, z up, y towards the eye */
export const threeOf = (s: number[]): [number, number, number] => [s[0], s[2], -s[1]];

/** a path in the drawing's own axes */
export function threePath(p: Path): Path {
  const xs = new Float64Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) xs.set(threeOf([p.xs[i * 3], p.xs[i * 3 + 1], p.xs[i * 3 + 2]]), i * 3);
  return { xs, dim: 3, count: p.count, dt: p.dt };
}

export type Peak = { t: number; v: number };

/** the local maxima of one coordinate of a path between two times */
export function peaksOf(p: Path, coord: number, from = 0, to = Infinity): Peak[] {
  const out: Peak[] = [];
  for (let i = 1; i + 1 < p.count; i += 1) {
    const v = p.xs[i * 3 + coord];
    const t = i * p.dt;
    if (t >= from && t <= to && v > p.xs[i * 3 - 3 + coord] && v >= p.xs[i * 3 + 3 + coord]) out.push({ t, v });
  }
  return out;
}

/** the times of the throws of the chaotic path: the peaks of z above the spike */
const throws = () => peaksOf(seriesOf(CHAOS), COORD_Z).filter((k) => k.v > SPIKE && k.t > THROWS_FROM);

/** the stretch of the chaotic path the first picture follows: from just after one throw to just after the next */
export function throwSpan(): { from: number; to: number; peak: number } {
  const [first, second] = throws();
  return { from: first.t + AFTER_FIRST, to: second.t + AFTER_SECOND, peak: second.t };
}

const rowStart = () => throwSpan().peak - ROW_LEAD;
/** the time after the row's start at which the row is folded back by the throw */
export const foldTime = () => ROW_LEAD + ROW_FOLD;
/** the time after the row's start at which the row has gone round the stretching and folding three times more */
export const doughTime = () => foldTime() + ROW_LOOPS * LOOP_TIME;

/** how many whole circuits of stretching and folding the row has gone through since the first fold */
export const circuitsDone = (run: number) => Math.max(0, Math.floor((run - foldTime()) / LOOP_TIME + 1e-9));

let row: Path[] | null = null;
/** the paths of a row of neighbouring starts, spread along x about a state of the chaotic path, run for the dough time */
export function rowPaths(): Path[] {
  if (row) return row;
  const mid = stateAt(seriesOf(CHAOS), rowStart());
  const n = Math.round(doughTime() / DT) + 2;
  row = Array.from({ length: ROW_N }, (_, i) => integrate(field(CHAOS), [mid[0] + ROW_SPREAD * ((2 * i) / (ROW_N - 1) - 1), mid[1], mid[2]], DT, n, "rk4"));
  return row;
}

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** the length of the row, from its first member to its last, a time after its start */
export const rowLength = (run: number) => dist(stateAt(rowPaths()[0], run), stateAt(rowPaths()[ROW_N - 1], run));
/** the two members of the row that start as neighbours */
export const PAIR: [number, number] = [Math.floor(ROW_N / 2), Math.floor(ROW_N / 2) + 1];
/** the distance between those two members a time after the row's start */
export const pairGap = (run: number) => dist(stateAt(rowPaths()[PAIR[0]], run), stateAt(rowPaths()[PAIR[1]], run));

/** the number of different heights of the peaks of x at a setting c, to the tolerance the peaks repeat to */
export function heightsCount(c: number): number {
  const seen: number[] = [];
  for (const k of peaksOf(seriesOf(c), COORD_X, HEIGHTS_FROM)) if (!seen.some((s) => Math.abs(s - k.v) < SAME)) seen.push(k.v);
  return seen.length;
}

/** the first heights of the peaks of x at a setting c, in the order they come */
export const heightsOf = (c: number, count: number): number[] => peaksOf(seriesOf(c), COORD_X).slice(0, count).map((k) => k.v);

const GRAPH_N = 120;
export type RowSeries = { length: number[]; gap: number[]; lengthTop: number; gapTop: number; span: number };
let series: RowSeries | null = null;
/** the length of the row and the gap of the pair against the time since the row's start, in even samples up to the dough time */
export function rowSeries(): RowSeries {
  if (series) return series;
  const span = doughTime();
  const at = (k: number) => (span * k) / GRAPH_N;
  const length = Array.from({ length: GRAPH_N + 1 }, (_, k) => rowLength(at(k)));
  const gap = Array.from({ length: GRAPH_N + 1 }, (_, k) => pairGap(at(k)));
  series = { length, gap, lengthTop: Math.max(...length), gapTop: Math.max(...gap), span };
  return series;
}

// the machine of the first steps: the band is pulled from half its full length to the full length, then its right half is folded back over its left
export const TENT_MID = 0.5;
export const MOST_PULLS = 6;
/** the places of the two raisins along the band at the start, as shares of the band */
export const RAISINS: [number, number] = [0.1, 0.28];
/** where a raisin stands along the band after a number of whole pulls, as a share of the band */
export function raisinAfter(start: number, pulls: number): number {
  let a = start;
  for (let k = 0; k < Math.floor(pulls); k += 1) a = a < TENT_MID ? 2 * a : 2 - 2 * a;
  return a;
}
export type Band = { main: number; tail: number; thick: number; at: [number, number]; onTail: [boolean, boolean] };
/**
 * the band after a number of pulls, in shares of its full length: the end of the part that stays, the end of the folded part
 * (equal to the mid point when there is no fold), how thick the band is against the thinnest, and the place of each raisin
 */
export function bandAt(phase: number): Band {
  const k = Math.floor(phase);
  const f = phase - k;
  const half = TENT_MID;
  const start = RAISINS.map((s) => raisinAfter(s, k));
  if (f < half) {
    const len = half + f;
    return { main: len, tail: len, thick: 1 / len, at: [start[0] * len, start[1] * len], onTail: [false, false] };
  }
  const g = (f - half) / half;
  const place = (a: number) => (a <= half ? a : a + g * (1 - 2 * a));
  return { main: half, tail: 1 - g, thick: 1, at: [place(start[0]), place(start[1])], onTail: [start[0] > half, start[1] > half] };
}
/** the distance between the two raisins, in half lengths of the band */
export const raisinGap = (phase: number) => Math.abs(bandAt(phase).at[0] - bandAt(phase).at[1]) / TENT_MID;

let pairs: [number, number][] | null = null;
/** every peak of x of the chaotic path against the next one */
export function pairsOf(): [number, number][] {
  if (pairs) return pairs;
  const p = integrate(field(CHAOS), START, DT, Math.round(LONG_SPAN / DT), "rk4", DISCARD);
  const list = peaksOf(p, COORD_X).map((k) => k.v);
  pairs = list.slice(0, PAIRS).map((v, i) => [v, list[i + 1]]);
  return pairs;
}
