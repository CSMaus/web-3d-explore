import { oscillator, step } from "@/systems/flow";
import type { Method } from "@/systems/flow";

/**
 * the test of the stepping methods on a weight on a spring: after one turn the exact state is the start, so the
 * distance from the start is the error of the method
 */
export const TURN = 2 * Math.PI;
export const METHODS: Method[] = ["euler", "midpoint", "rk4"];

/** the steps a turn of the first picture, and of the halving the story shows first */
export const COARSE = 16;
export const FIRST = 256;
/** the halvings the order chart looks at after FIRST */
const HALVINGS = 3;
/** the accuracies a reader can ask for: the largest error allowed after one turn */
export const AIMS = [0.1, 0.01, 0.001, 0.0001];

// errors at or below this are at the rounding limit of the computer, so a slope leaves them out
const ROUNDING = 1e-13;
const LEVELS = HALVINGS + 2;

type Point = [number, number];
export type Row = { steps: number; error: number; dt: number; energy: number; trail: Point[] };

const rule = oscillator(0, 1);

/**
 * the error after a whole number of turns, so the end time lands exactly on the exact answer. an end time a
 * fraction of a step past the period contributes an error of its own that swamps the method's
 */
export function errorAfter(how: Method, steps: number, turns: number) {
  const dt = (TURN * turns) / steps;
  let x = [1, 0];
  const trail: Point[] = [[1, 0]];
  for (let i = 0; i < steps; i++) {
    x = step(rule, x, i * dt, dt, how);
    trail.push([x[0], x[1]]);
  }
  return { error: Math.hypot(x[0] - 1, x[1]), dt, energy: (x[0] ** 2 + x[1] ** 2) / 2, trail };
}

/** the error after one turn of this many steps, without keeping the path: for counting steps when there are very many */
export function endError(how: Method, steps: number): number {
  const dt = TURN / steps;
  let x = [1, 0];
  for (let i = 0; i < steps; i++) x = step(rule, x, i * dt, dt, how);
  return Math.hypot(x[0] - 1, x[1]);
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
export function rowOf(how: Method, steps: number): Row {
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
  step((x, t) => { n += 1; return rule(x, t); }, [1, 0], 0, 1, how);
  return n;
}

const fewestKnown = new Map<string, number>();
/** the fewest steps a turn with which a method ends within an error of its start: doubling, then halving the gap */
export function fewest(how: Method, aim: number): number {
  const key = `${how} ${aim}`;
  const known = fewestKnown.get(key);
  if (known !== undefined) return known;
  const ok = (n: number) => endError(how, n) <= aim;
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

/** the readings of the rule a method needs for an accuracy: its steps a turn times the readings of one step */
export const totalReads = (how: Method, aim: number): number => fewest(how, aim) * readsOf(how);

/** how many times the error of a method falls when the piece is halved for the k-th time after FIRST steps a turn */
export function factorOf(how: Method, k: number): number {
  return rowOf(how, FIRST * 2 ** k).error / rowOf(how, FIRST * 2 ** (k + 1)).error;
}

/** the order of a method: the slope of its line of error against step length, over the halvings from FIRST */
export function orderOf(how: Method): number {
  return slopeOf(Array.from({ length: LEVELS }, (_, i) => rowOf(how, FIRST * 2 ** i)));
}
