import { step } from "@/systems/flow";
import type { Field, Vec } from "@/systems/flow";
import { orbit } from "@/systems/maps";
import type { Family } from "@/systems/maps";

/**
 * where a repeated rule splits: the r at which a cycle of p values gives way to one of 2p values, found as the
 * r and x at which the cycle returns to itself and the slope along it is minus 1
 */
const SETTLE = 6000;
const SEED_X = 0.3;
const JACOBIAN_H = 1e-7;
const ROUNDS = 60;
const TIGHT = 1e-12;
// the r at which each cycle is read, a little below its own split, where the cycle is stable
const READ_AT = [2.9, 3.4, 3.5];

type Slope = (r: number) => (x: number) => number;

/** the value after p applications and the slope along them */
function through(family: Family, slope: Slope, r: number, x: number, p: number): [number, number] {
  const f = family(r);
  const s = slope(r);
  let v = x;
  let m = 1;
  for (let i = 0; i < p; i += 1) {
    m *= s(v);
    v = f(v);
  }
  return [v, m];
}

/** the two conditions of a split: the cycle closes, and the slope along it is minus 1 */
const gap = (family: Family, slope: Slope, p: number, r: number, x: number): [number, number] => {
  const [v, m] = through(family, slope, r, x, p);
  return [v - x, m + 1];
};

/** the r of the split of a cycle of p values, by Newton's method from the cycle the rule settles on at `from` */
export function splitOf(family: Family, slope: Slope, p: number, from: number): number {
  let r = from;
  let x = orbit(family(r), SEED_X, 1, SETTLE)[0];
  for (let i = 0; i < ROUNDS; i += 1) {
    const [a, b] = gap(family, slope, p, r, x);
    const [ar, br] = gap(family, slope, p, r + JACOBIAN_H, x);
    const [ax, bx] = gap(family, slope, p, r, x + JACOBIAN_H);
    const j = [[(ar - a) / JACOBIAN_H, (ax - a) / JACOBIAN_H], [(br - b) / JACOBIAN_H, (bx - b) / JACOBIAN_H]];
    const det = j[0][0] * j[1][1] - j[0][1] * j[1][0];
    if (!det) break;
    const dr = (a * j[1][1] - b * j[0][1]) / det;
    const dx = (j[0][0] * b - j[1][0] * a) / det;
    r -= dr;
    x -= dx;
    if (Math.abs(dr) + Math.abs(dx) < TIGHT) break;
  }
  return r;
}

/** the first splits of the rule: 1 value to 2, 2 to 4, 4 to 8 */
export const firstSplits = (family: Family, slope: Slope): number[] => READ_AT.map((from, k) => splitOf(family, slope, 2 ** k, from));

export type Column = { p: number; values: number[] };

type Pick = (prev: Vec, now: Vec, next: Vec) => number | null;

/** the sweep settings of a flow's diagram: the time step, the first long start, the short start of each column, the values kept */
export type SweepTimes = { dt: number; first: number; short: number; keep: number };

/**
 * the diagram of a flow with one setting turned slowly: each column goes on from where the column before ended,
 * so the approach to the new setting is short, and only the first column throws a long start away
 */
export function sweepOf(make: (p: number) => Field, from: number, to: number, columns: number, dt: number, first: number, short: number, keep: number, pick: Pick): Column[] {
  const out: Column[] = [];
  let state: Vec = [1, 1, 1];
  for (let c = 0; c < columns; c += 1) {
    const p = from + ((to - from) * c) / Math.max(1, columns - 1);
    const f = make(p);
    let t = 0;
    for (let i = 0; i < (c === 0 ? first : short); i += 1) {
      state = step(f, state, t, dt, "rk4");
      t += dt;
    }
    let now = state;
    let before = now;
    const values: number[] = [];
    for (let i = 0; i < keep; i += 1) {
      const next = step(f, now, t, dt, "rk4");
      t += dt;
      const v = pick(before, now, next);
      if (v !== null && Number.isFinite(v)) values.push(v);
      before = now;
      now = next;
    }
    state = now;
    out.push({ p, values });
  }
  return out;
}

/** how many different values a column holds, two values within the tolerance counting as one */
export function distinctIn(values: ArrayLike<number>, tol: number): number {
  const seen: number[] = [];
  for (let i = 0; i < values.length; i += 1) if (!seen.some((s) => Math.abs(s - values[i]) < tol)) seen.push(values[i]);
  return seen.length;
}

/**
 * the places a diagram of a flow splits: the first column from which the count of values stays 2, then 4, then 8
 * for `hold` columns running, and the setting at that column
 */
export function flowSplits(columns: Column[], tol: number, hold: number, count: number): number[] {
  const counts = columns.map((c) => distinctIn(c.values, tol));
  const out: number[] = [];
  for (let k = 1; k <= count; k += 1) {
    const want = 2 ** k;
    const at = counts.findIndex((_, i) => counts.slice(i, i + hold).length === hold && counts.slice(i, i + hold).every((n) => n === want));
    if (at < 0) break;
    out.push(columns[at].p);
  }
  return out;
}

/**
 * the splits of a flow's diagram found on a grid of `fine` over the stretch where they stand. a coarse sweep that
 * jumps from column to column leaves a cycle unsettled near its split, so the count of values shows a split too
 * early; here each column has time to settle (`times.short`) and the steps are small
 */
export function fineSplits(make: (p: number) => Field, from: number, to: number, fine: number, times: SweepTimes, pick: Pick, tol: number, hold: number, count: number): number[] {
  const columns = sweepOf(make, from, to, Math.round((to - from) / fine) + 1, times.dt, times.first, times.short, times.keep, pick);
  return flowSplits(columns, tol, hold, count);
}
