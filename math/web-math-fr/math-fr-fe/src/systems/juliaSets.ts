import { boxDim } from "@/systems/ifs";
import { escapeStep, meetingPoint, preimagesOf, zeroEscapes } from "@/systems/escape";
import type { C } from "@/systems/escape";

/**
 * the maths of the second half of the page on Julia sets that `escape.ts` does not hold: the points of the boundary of the figure and the dimension that the count of
 * cells gives for them, the test of the chapter as a yes or no, and the values of c that the plane of values is tested at, in an order that never changes
 */

/** whether the figure for c is whole, by the orbit of zero: zero stays within the steps tried */
export const isWhole = (c: C): boolean => zeroEscapes(c) === null;

// --- the boundary and its dimension ---

/** how many times the points are taken back from the fixed point: 2 to this power points of the boundary */
export const BOUNDARY_DEPTH = 15;
/** the cuts of the count of cells: the number of cells across the figure, from few to many */
export const BOUNDARY_CUTS = [16, 32, 64, 128, 256];

/** the fixed point of z squared plus c that the step pushes away from itself, so it lies on the boundary (the one of the two that the step stretches the more) */
export function boundaryRoot(c: C): C {
  const near = meetingPoint(c);
  const far: C = [1 - near[0], -near[1]];
  return Math.hypot(near[0], near[1]) > Math.hypot(far[0], far[1]) ? near : far;
}

/**
 * the points of the boundary of the figure for c: the points that the step takes to a fixed point of the boundary, taken back `depth` times, which are 2 to the power
 * `depth` points that lie on the boundary and fill it as the depth grows. it serves a figure of one piece, a figure with a line only and a dust alike
 */
export function boundaryPoints(c: C, depth: number = BOUNDARY_DEPTH): C[] {
  const levels = preimagesOf(boundaryRoot(c), c, depth);
  return levels[levels.length - 1];
}

const KNOWN = new Map<string, number>();

/** the dimension of the boundary for c by the count of cells (`boxDim` of the chapter on dimension) over the points of the boundary; 0 where the count cannot be made */
export function boundaryDimension(c: C): number {
  const key = `${c[0]},${c[1]}`;
  const known = KNOWN.get(key);
  if (known !== undefined) return known;
  const points = boundaryPoints(c);
  const [xs, ys] = [Float64Array.from(points, ([x]) => x), Float64Array.from(points, ([, y]) => y)];
  const found = boxDim(xs, ys, points.length, { cuts: BOUNDARY_CUTS }) ?? 0;
  KNOWN.set(key, found);
  return found;
}

// --- the values of c that the plane of values is tested at ---

/** the number of values of c each press of the button tests, and the most presses */
export const TESTED_PER_PRESS = 200;

/** the radical inverse of an index in a base: the share from 0 to 1 that the index stands at in the sequence of that base */
function radical(index: number, base: number): number {
  let [share, result, rest] = [1, 0, index + 1];
  while (rest > 0) {
    share /= base;
    result += share * (rest % base);
    rest = Math.floor(rest / base);
  }
  return result;
}

/** the k-th value of c tested, in a window: the points of the sequence of Halton in bases 2 and 3, which fill the window evenly and are the same at every opening of the page */
export function testedValue(k: number, window: { xMin: number; xMax: number; yMin: number; yMax: number }): C {
  return [window.xMin + radical(k, 2) * (window.xMax - window.xMin), window.yMin + radical(k, 3) * (window.yMax - window.yMin)];
}

/** the step at which zero leaves for a value of c, within the steps a mark of the plane is tested at, or -1 when it stays */
export const leavesAt = (c: C): number => escapeStep(0, 0, c[0], c[1]);
