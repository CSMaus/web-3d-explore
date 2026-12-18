import { abs, add, mul, square } from "@/systems/complex";
import type { C } from "@/systems/complex";
import { ESCAPE_MOST, ESCAPE_RADIUS, shadeAt, zeroEscapes } from "@/systems/escape";

/**
 * the maths of the chapter on the Mandelbrot set: the orbit of zero for a given c, the check "stays or leaves", the length of the cycle the orbit comes to, the parts of the set
 * (the heart, the disc round -1, the buds with their numbers), the places of the doublings on the axis, and the match between the number r of the pond and the number c. the scene
 * and the table of numbers of the chapter read their numbers from here, so a picture and a test can never disagree
 */

/** the radius the check uses (a point whose orbit leaves the disc of this radius never comes back) and the most steps the picture counts before it says a point stays: those of `escape.ts`, shared with chapter 8 */
export { ESCAPE_RADIUS } from "@/systems/escape";
export const SHOWN_STEPS = ESCAPE_MOST;

/** the orbit of zero under z -> z^2 + c: `n + 1` points, from the start 0 */
export function zeroOrbit(c: C, n: number): C[] {
  const path: C[] = [[0, 0]];
  let z: C = [0, 0];
  for (let i = 0; i < n; i += 1) {
    z = add(square(z), c);
    path.push(z);
  }
  return path;
}

/** the number of the step at which the orbit of zero first leaves the disc of radius 2, as the colouring counts it (the first step is 1), or null when it has not left in `most` steps */
export const escapeSteps = (c: C, most = SHOWN_STEPS): number | null => zeroEscapes(c, most);

/** whether the orbit of zero stays: the point is in the Mandelbrot set (as far as `most` steps tell) */
export const stays = (c: C, most = SHOWN_STEPS): boolean => escapeSteps(c, most) === null;

/**
 * the share of the palette a point of the plane of values of c takes, 0 to 1, or -1 for a point whose orbit stays: the shade of `escape.ts`, the one the layer of the set
 * and the experiment under the story paint with, taken with zero as the start
 */
export const paletteShare = (c: C, iters = SHOWN_STEPS): number => shadeAt(0, 0, c[0], c[1], iters);

// --- the cycle the orbit comes to ---

/** the steps taken before the orbit is taken to have settled, and the longest cycle looked for */
const SETTLE = 1500;
export const MOST_CYCLE = 12;
const SAME = 1e-4;

const cycleCache = new Map<string, C[] | null>();

/**
 * the points of the cycle the orbit of zero comes to, in the order the orbit visits them, or null when it does not come to one (a point of the boundary, or outside the set).
 * a point that comes to one place has a cycle of one point, a point of the disc has two, a bud of number 3 has three
 */
export function cycleOf(c: C): C[] | null {
  const key = `${c[0]},${c[1]}`;
  if (cycleCache.has(key)) return cycleCache.get(key) ?? null;
  let z: C = [0, 0];
  for (let i = 0; i < SETTLE; i += 1) {
    z = add(square(z), c);
    if (abs(z) > ESCAPE_RADIUS) {
      remember(key, null);
      return null;
    }
  }
  const walk: C[] = [z];
  for (let i = 0; i < MOST_CYCLE; i += 1) walk.push(add(square(walk[i]), c));
  let found: C[] | null = null;
  for (let p = 1; p <= MOST_CYCLE && !found; p += 1) {
    if (abs([walk[p][0] - walk[0][0], walk[p][1] - walk[0][1]]) < SAME) found = walk.slice(0, p);
  }
  remember(key, found);
  return found;
}

function remember(key: string, value: C[] | null): void {
  if (cycleCache.size > 400) cycleCache.clear();
  cycleCache.set(key, value);
}

/** the length of the cycle the orbit of zero comes to at c: 0 where it comes to none */
export const cycleLength = (c: C): number => cycleOf(c)?.length ?? 0;

// --- the parts of the set ---

/** the multiplier of the fixed point of z^2 + c the orbit comes to: its size is under 1 exactly where c is in the heart */
const heartMultiplier = (c: C): C => {
  // 1 - sqrt(1 - 4c)
  const [re, im] = [1 - 4 * c[0], -4 * c[1]];
  const root = Math.sqrt(Math.hypot(re, im));
  const angle = Math.atan2(im, re) / 2;
  return [1 - root * Math.cos(angle), -root * Math.sin(angle)];
};

/** whether c is in the heart, the largest part of the set: the points whose orbit of zero comes to one point */
export const inHeart = (c: C, margin = 1): boolean => abs(heartMultiplier(c)) < margin;

/** the circle on the left: its centre and its radius */
export const DISC_CENTRE: C = [-1, 0];
export const DISC_RADIUS = 0.25;

/** whether c is in the circle on the left, the points whose orbit of zero comes to a cycle of two points */
export const inDisc = (c: C, margin = 1): boolean => Math.hypot(c[0] - DISC_CENTRE[0], c[1] - DISC_CENTRE[1]) < DISC_RADIUS * margin;

/** the point of the heart nearest to c along the way to its middle, kept this share of the way from the edge: a point dragged out of the heart stays in it */
export function holdInHeart(c: C, margin = 0.95): C {
  const m = heartMultiplier(c);
  const size = abs(m);
  if (size < margin) return c;
  // c = (m / 2)(1 - m / 2) for the multiplier m of the fixed point, so a shorter multiplier of the same angle is a point of the heart on the same side
  const held: C = [(m[0] / size) * margin, (m[1] / size) * margin];
  const half: C = [held[0] / 2, held[1] / 2];
  return mul(half, [1 - half[0], -half[1]]);
}

/** the point of the circle on the left nearest to c, kept this share of the radius from the edge */
export function holdInDisc(c: C, margin = 0.95): C {
  const [dx, dy] = [c[0] - DISC_CENTRE[0], c[1] - DISC_CENTRE[1]];
  const size = Math.hypot(dx, dy);
  const most = DISC_RADIUS * margin;
  return size <= most ? c : [DISC_CENTRE[0] + (dx / size) * most, DISC_CENTRE[1] + (dy / size) * most];
}

/** the closed line of the edge of the heart, in the numbers of the plane: the points c = e^(it) / 2 - e^(2it) / 4 */
export function heartEdge(points = 160): C[] {
  return Array.from({ length: points + 1 }, (_, i): C => {
    const t = (2 * Math.PI * i) / points;
    return [Math.cos(t) / 2 - Math.cos(2 * t) / 4, Math.sin(t) / 2 - Math.sin(2 * t) / 4];
  });
}

/** the closed line of the edge of the circle on the left */
export function discEdge(points = 96): C[] {
  return Array.from({ length: points + 1 }, (_, i): C => [DISC_CENTRE[0] + DISC_RADIUS * Math.cos((2 * Math.PI * i) / points), DISC_CENTRE[1] + DISC_RADIUS * Math.sin((2 * Math.PI * i) / points)]);
}

// --- the buds ---

export type Bud = {
  /** the number written on the bud: the length of the cycle the orbit of zero comes to inside it */
  period: 3 | 4 | 5;
  /** the middle of the bud: the c at which zero comes back to itself after `period` steps */
  centre: C;
  /** the bud above the axis (the one below is its mirror image) */
  up: boolean;
};

/** the c nearest to a guess at which the orbit of zero returns to zero after `period` steps (Newton's method on the number z_period(c)) */
export function centreNear(guess: C, period: number): C {
  let c = guess;
  for (let i = 0; i < 40; i += 1) {
    let z: C = [0, 0];
    let d: C = [0, 0];
    for (let k = 0; k < period; k += 1) {
      d = add(mul([2 * z[0], 2 * z[1]], d), [1, 0]);
      z = add(square(z), c);
    }
    const den = d[0] * d[0] + d[1] * d[1];
    if (den === 0) break;
    const step: C = [(z[0] * d[0] + z[1] * d[1]) / den, (z[1] * d[0] - z[0] * d[1]) / den];
    c = [c[0] - step[0], c[1] - step[1]];
    if (Math.hypot(step[0], step[1]) < 1e-14) break;
  }
  return c;
}

// the guesses are the middles of the bulbs of rotation number 1/3, 1/4 and 1/5, to a few hundredths; Newton's method sets them exactly
const GUESSES: [3 | 4 | 5, C][] = [
  [3, [-0.12, 0.745]],
  [4, [0.28, 0.53]],
  [5, [0.38, 0.335]],
];

/** the buds that carry a number: the number 3 above the axis and below it, the numbers 4 and 5 above it (below it they are the mirror image), the larger first */
export const BUDS: Bud[] = GUESSES.flatMap(([period, guess]): Bud[] => {
  const centre = centreNear(guess, period);
  const up: Bud = { period, centre, up: true };
  return period === 3 ? [up, { period, centre: [centre[0], -centre[1]], up: false }] : [up];
});

/** the index of the bud under a point, counting a bud as large as its reach in numbers (the finger of a phone is larger than a bud), or -1: the nearest of the buds within reach */
export function budAt(point: C, reach: number): number {
  let [best, least] = [-1, Infinity];
  BUDS.forEach((bud, i) => {
    const d = Math.hypot(point[0] - bud.centre[0], point[1] - bud.centre[1]);
    if (d <= Math.max(reach, budRadius(bud)) && d < least) [best, least] = [i, d];
  });
  return best;
}

/** whether c is in the bud: the orbit of zero comes to a cycle of that bud's length, near its middle */
export const inBud = (c: C, bud: Bud): boolean => cycleLength(c) === bud.period && Math.hypot(c[0] - bud.centre[0], c[1] - bud.centre[1]) < 0.3;

const EDGES = new Map<Bud, C[]>();

/** the line of the edge of a bud, found by going out from its middle in every direction to the last point of the bud */
export function budEdge(bud: Bud, points = 72): C[] {
  const known = EDGES.get(bud);
  if (known) return known;
  const most = 0.25 / bud.period;
  const line = Array.from({ length: points + 1 }, (_, i): C => {
    const a = (2 * Math.PI * (i % points)) / points;
    let [lo, hi] = [0, most];
    for (let k = 0; k < 14; k += 1) {
      const mid = (lo + hi) / 2;
      if (inBud([bud.centre[0] + mid * Math.cos(a), bud.centre[1] + mid * Math.sin(a)], bud)) lo = mid;
      else hi = mid;
    }
    return [bud.centre[0] + lo * Math.cos(a), bud.centre[1] + lo * Math.sin(a)];
  });
  EDGES.set(bud, line);
  return line;
}

/** about how far the edge of a bud is from its middle, in numbers of the plane */
export function budRadius(bud: Bud): number {
  const edge = budEdge(bud, 12);
  return edge.reduce((sum, p) => sum + Math.hypot(p[0] - bud.centre[0], p[1] - bud.centre[1]), 0) / edge.length;
}

// --- the spokes of a bud ---

export type Antenna = {
  /** the number of the bud and so of the spokes */
  period: 3 | 4 | 5;
  /** the point where the spokes meet, over the top of the bud */
  tip: C;
  /** the direction of each spoke from the tip, in radians: the first points back to the bud */
  spokes: number[];
};

/**
 * the point over the top of the bud of this number where its spokes meet. there the orbit of zero lands on a fixed point of z^2 + c whose multiplier turns by 1/period of a turn,
 * and as many spokes meet as the turn is a share of: it is found by Newton's method on z_k(c) - z_(k+1)(c) from a grid of starts over the bud, and the root nearest to the bud that
 * has this turn is taken
 */
export function antennaOf(period: 3 | 4 | 5): Antenna {
  const bud = BUDS.find((b) => b.period === period && b.up);
  if (!bud) throw new Error(`no bud of number ${period}`);
  let best: C | null = null;
  let nearest = Infinity;
  for (let k = 2; k <= 12; k += 1) {
    for (let i = 0; i <= 14; i += 1) {
      for (let j = 0; j <= 14; j += 1) {
        const start: C = [bud.centre[0] - 0.25 + (0.5 * i) / 14, bud.centre[1] + (0.6 * j) / 14];
        const root = landing(start, k);
        if (!root || root[1] <= bud.centre[1]) continue;
        const d = Math.hypot(root[0] - bud.centre[0], root[1] - bud.centre[1]);
        if (d < nearest && turnOf(root, k, period)) [best, nearest] = [root, d];
      }
    }
  }
  if (!best) throw new Error(`no spokes found over the bud of number ${period}`);
  const back = Math.atan2(bud.centre[1] - best[1], bud.centre[0] - best[0]);
  return { period, tip: best, spokes: Array.from({ length: period }, (_, i) => back + (2 * Math.PI * i) / period) };
}

/** the root of z_k(c) = z_(k+1)(c) that Newton's method reaches from a start, or null */
function landing(start: C, k: number): C | null {
  let c = start;
  for (let i = 0; i < 60; i += 1) {
    let z: C = [0, 0];
    let d: C = [0, 0];
    for (let n = 0; n < k; n += 1) {
      d = add(mul([2 * z[0], 2 * z[1]], d), [1, 0]);
      z = add(square(z), c);
    }
    const next = add(square(z), c);
    const dn = add(mul([2 * z[0], 2 * z[1]], d), [1, 0]);
    const [f, df]: [C, C] = [[z[0] - next[0], z[1] - next[1]], [d[0] - dn[0], d[1] - dn[1]]];
    const den = df[0] * df[0] + df[1] * df[1];
    if (den < 1e-18) return null;
    const step: C = [(f[0] * df[0] + f[1] * df[1]) / den, (f[1] * df[0] - f[0] * df[1]) / den];
    c = [c[0] - step[0], c[1] - step[1]];
    if (!Number.isFinite(c[0]) || abs(c) > 3) return null;
    if (Math.hypot(step[0], step[1]) < 1e-13) return c;
  }
  return null;
}

/** whether the orbit of zero at c lands, after k steps, on a repelling fixed point whose multiplier turns by 1/period of a turn */
function turnOf(c: C, k: number, period: number): boolean {
  const z = zeroOrbit(c, k)[k];
  const m: C = [2 * z[0], 2 * z[1]];
  if (abs(m) <= 1.0001) return false;
  const turn = (((Math.atan2(m[1], m[0]) / (2 * Math.PI)) % 1) + 1) % 1;
  return Math.abs(turn - 1 / period) < 0.002;
}

// --- the axis: the doublings of the period, and the pond ---

/** the number r of the pond at which the period of the pond doubles, from 2 to 4, to 8, to 16 */
export const DOUBLING_R = [3, 1 + Math.sqrt(6), 3.5440903596, 3.5644072661];
/** the number r of the pond where the doublings end */
export const LIMIT_R = 3.5699456719;

/** the number c that matches the number r of the pond: the step x -> r x (1 - x) becomes z -> z^2 + c with c = r / 2 - r^2 / 4 */
export const cOfR = (r: number): number => r / 2 - (r * r) / 4;
/** the number r of the pond that matches the number c on the axis (c under 1/4) */
export const rOfC = (c: number): number => 1 + Math.sqrt(1 - 4 * c);

/** the places on the axis where the period doubles, and where the doublings end */
export const DOUBLING_C = DOUBLING_R.map(cOfR);
export const LIMIT_C = cOfR(LIMIT_R);
/** the lengths of the stretches of the axis between the doublings: from the first to the second, and so on */
export const GAPS = DOUBLING_C.slice(1).map((c, i) => DOUBLING_C[i] - c);
/** the ratio of one stretch to the next */
export const GAP_RATIOS = GAPS.slice(1).map((g, i) => GAPS[i] / g);
/** the limit the ratios come to: the number of Feigenbaum */
export const FEIGENBAUM = 4.669;

/** the pairs of the number r of the pond and the number c on the axis that the chapter names */
export const MATCHES: { r: number; c: number }[] = [
  { r: 3, c: -0.75 },
  { r: 3.449, c: -1.25 },
  { r: 3.83, c: -1.75 },
  { r: 4, c: -2 },
];

/** the small copy of the set on the axis, and the place of the spirals */
export const MINI_C: C = [-1.75, 0];
export const SPIRAL_C: C = [-0.75, 0.1];
/** the dimension of the boundary of the set */
export const BOUNDARY_DIMENSION = 2;
