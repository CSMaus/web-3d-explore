import { integrate, oscillator, predatorPrey, vanDerPol } from "@/systems/flow";
import type { Field } from "@/systems/flow";

/** the paths of the phase page: a state is a pair, a position and a speed, or the numbers of two kinds of animal */
export type Point = [number, number];

// the swing is pushed once at its lowest place with this speed
export const PUSH = 1.6;
export const PUSHED: Point = [0, PUSH];
// the friction of the swing with friction, and the strength of the self-driven swing
export const FRICTION = 0.3;
export const DRIVE = 1;
// the rule for hares and lynxes: growth, eating, dying, feeding; its rest state is at (3, 2)
const HUNT = { grow: 1, eat: 0.5, die: 0.75, feed: 0.25 };
export const HUNT_REST: Point = [HUNT.die / HUNT.feed, HUNT.grow / HUNT.eat];

// the time step of a path, and the longest time a path is worked out for
const DT = 0.02;
export const SPAN = 30;
// a friction is rounded to this many parts of one before its path is looked up, so the paths kept stay few
const PARTS = 100;
const COUNT = Math.round(SPAN / DT) + 1;

export const dampedField = (damp: number): Field => oscillator(damp, 1);
export const drivenField: Field = vanDerPol(DRIVE);
export const huntField: Field = predatorPrey(HUNT.grow, HUNT.eat, HUNT.die, HUNT.feed);

const kept = new Map<string, Float64Array>();
function walk(f: Field, key: string, start: Point): Float64Array {
  const known = kept.get(key);
  if (known) return known;
  const xs = integrate(f, [start[0], start[1]], DT, COUNT, "rk4").xs;
  kept.set(key, xs);
  return xs;
}

/** the state a path has at a time, between its two nearest steps; after the last step it stays there */
function onWalk(xs: Float64Array, u: number): Point {
  const last = xs.length / 2 - 1;
  const k = Math.max(0, Math.min(last, u / DT));
  const i = Math.min(last - 1, Math.floor(k));
  const s = k - i;
  return [xs[i * 2] + (xs[i * 2 + 2] - xs[i * 2]) * s, xs[i * 2 + 1] + (xs[i * 2 + 3] - xs[i * 2 + 1]) * s];
}

const roundOf = (v: number) => Math.round(v * PARTS) / PARTS;
const keyOf = (name: string, start: Point) => `${name} ${start[0].toFixed(2)} ${start[1].toFixed(2)}`;

/** the swing with this friction, from a start, at a time */
export function dampedAt(damp: number, start: Point, u: number): Point {
  const d = roundOf(damp);
  return onWalk(walk(dampedField(d), keyOf(`swing ${d}`, start), start), u);
}

/** the self-driven swing, from a start, at a time */
export const drivenAt = (start: Point, u: number): Point => onWalk(walk(drivenField, keyOf("driven", start), start), u);

// the self-driven paths are on their loop from this time on
export const LOOP_FROM = 20;

/** how long one turn of the self-driven loop takes: the time between two crossings of the middle position to the right, on the path from inside */
export function drivenPeriod(): number {
  const times: number[] = [];
  for (let u = LOOP_FROM; u < SPAN && times.length < 2; u += DT) {
    const [a, b] = [drivenAt(PUSHED, u)[0], drivenAt(PUSHED, u + DT)[0]];
    if (a < 0 && b >= 0) times.push(u + (DT * -a) / (b - a));
  }
  return times.length === 2 ? times[1] - times[0] : 2 * Math.PI;
}

/** the numbers of hares and lynxes, from a start, at a time */
export const huntAt = (start: Point, u: number): Point => onWalk(walk(huntField, keyOf("hunt", start), start), u);

/** how long one round of the hares and lynxes takes: the time between two upward crossings of the lynx number through its starting value */
export function huntPeriod(start: Point): number {
  const times: number[] = [];
  for (let u = DT; u < SPAN && times.length < 1; u += DT) {
    const [a, b] = [huntAt(start, u)[1], huntAt(start, u + DT)[1]];
    if (a < start[1] && b >= start[1]) times.push(u + (DT * (start[1] - a)) / (b - a));
  }
  return times.length === 1 ? times[0] : 2 * Math.PI;
}

/** the points of a path from one time to another, one every `step` of time, and the last at `up` */
export function traceOf(at: (u: number) => Point, from: number, up: number, step: number): Point[] {
  const out: Point[] = [];
  if (up <= from) return out;
  for (let u = from; u < up; u += step) out.push(at(u));
  out.push(at(up));
  return out;
}
