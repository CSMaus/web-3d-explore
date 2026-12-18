import { FIGURE_DIMS } from "@/systems/dimension";
import { ESCAPE_MOST } from "@/systems/escape";
import type { View } from "@/systems/escape";
import { BOUNDARY_DIMENSION, BUDS, MINI_C, SPIRAL_C, antennaOf, cOfR, centreNear } from "@/systems/mandelbrotStory";
import { bifurcation, orbit } from "@/systems/maps";
import type { Column, Family } from "@/systems/maps";
import type { C } from "@/systems/complex";

/**
 * the maths of the second half of the chapter on the Mandelbrot set (steps 11 to 21): the map of the values the orbit of zero comes to, for every c on the axis (the map of the
 * chapter on bifurcations, run on the step z squared plus c, built by the same `bifurcation` of `maps.ts`), the column of one c on it, the windows of the two enlargements, the window
 * of the period 3 on the axis, the three small copies of the set and the threads that tie them to the body, and the dimensions of the axis of step `dim`. the scene and the
 * table of numbers of the chapter read their numbers from here, so a picture and a test can never disagree
 */

// --- the map ---

/** the step of the chapter as a family of maps of `maps.ts`: the parameter is c, the number is z */
export const ZERO_FAMILY: Family = (c) => (z) => z * z + c;
/** two values of the map nearer than this are one dot of the picture */
const SAME = 1e-3;
/** the values larger than this are an orbit that has left, and are not drawn */
const MOST_VALUE = 2.5;

function distinct(values: Float64Array): Float64Array {
  const seen = new Set<number>();
  const kept: number[] = [];
  for (const v of values) {
    if (!Number.isFinite(v) || Math.abs(v) > MOST_VALUE) continue;
    const key = Math.round(v / SAME);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(v);
  }
  return Float64Array.from(kept);
}

/** the columns of the map of the orbit of zero, one for each c from `from` to `to` (`from` may be the larger: then c falls from one column to the next), the values kept after the approach */
export function mapColumns(from: number, to: number, columns: number, keep = 40, discard = 800): Column[] {
  return bifurcation(ZERO_FAMILY, from, to, columns, keep, discard, 0).map((column) => ({ r: column.r, values: distinct(column.values) }));
}

const KEPT_COLUMNS = new Map<string, number[]>();
const SETTLE = 2400;
const WATCH = 96;
/** the most values of one column that are told apart */
export const MOST_VALUES = 24;

/** the values the orbit of zero comes to at one c, told apart as the map tells them: 1 in the heart, 2 in the circle, 4, 8 and so on past each doubling, many in the chaos */
export function valuesAt(c: number): number[] {
  const key = c.toFixed(5);
  const known = KEPT_COLUMNS.get(key);
  if (known) return known;
  const run = distinct(orbit(ZERO_FAMILY(c), 0, WATCH, SETTLE));
  const kept = Array.from(run).slice(0, MOST_VALUES);
  if (KEPT_COLUMNS.size > 200) KEPT_COLUMNS.clear();
  KEPT_COLUMNS.set(key, kept);
  return kept;
}

// --- the window of the period 3 ---

/** the settings r of the pond between which the window of 3 values stands: it opens at 1 + the root of 8 and its branches have merged again at 3.8568 */
export const WINDOW_R: [number, number] = [1 + Math.sqrt(8), 3.8568];
/** the room the stripe and the frame keep round the window, in numbers of c, so the window is not drawn to its edge */
const WINDOW_ROOM = 0.01;
/** the stretch of the axis the window of 3 takes, with its room: the stripe on the map and the frame on the set stand over it */
export const WINDOW_C: [number, number] = [cOfR(WINDOW_R[1]) - WINDOW_ROOM, cOfR(WINDOW_R[0]) + WINDOW_ROOM];
/** the height over the axis of the frame round the small copy in the window, in numbers of c */
export const WINDOW_FRAME_UP = 0.05;

// --- the enlargements ---

/** the window of the plane of values of c that the layer of the set shows: the whole plane, as chapter 8 draws it */
export const WHOLE_VIEW: View = { x: -0.5, y: 0, w: 3 };

/**
 * the windows of an enlargement from the whole plane to a window of width `last` centred on `target`, in `steps` equal steps of the factor: the window of step k has the width of the
 * whole divided by the factor to the power k, and its centre goes to the target as its width does (it stands on the target in the last window), so the target stands in every window
 * and every window lies in the one before it, as long as the target is no farther from the middle of the whole than half its width
 */
export function zoomLevels(start: View, target: C, last: number, steps: number): View[] {
  const ratio = (last / start.w) ** (1 / steps);
  const end = last / start.w;
  return Array.from({ length: steps + 1 }, (_, k) => {
    const w = start.w * ratio ** k;
    // the share of the way from the start to the target that the centre has gone: 0 in the first window, 1 in the last
    const left = (w / start.w - end) / (1 - end);
    return { x: target[0] + (start.x - target[0]) * left, y: target[1] + (start.y - target[1]) * left, w };
  });
}

/** the middle of the body of the small copy of the set on the axis near c = -1.75 (its heart reaches -1.75, its circle -1.786), and the width of the last window of the enlargement */
export const COPY_AT: C = [-1.7685, 0];
export const COPY_WIDTH = 0.05;
export const COPY_STEPS = 6;
export const COPY_VIEWS: View[] = zoomLevels(WHOLE_VIEW, COPY_AT, COPY_WIDTH, COPY_STEPS);

/** the enlargement at the gap between the heart and the circle: eight halvings of the window */
export const DEEP_STEPS = 8;
export const DEEP_VIEWS: View[] = zoomLevels(WHOLE_VIEW, SPIRAL_C, WHOLE_VIEW.w / 2 ** DEEP_STEPS, DEEP_STEPS);

/** the steps the orbit is followed for in a window: the more it is enlarged the more steps the points near the edge need */
const MOST_PER_DOUBLING = 70;
const MOST_LIMIT = 1000;
export const mostFor = (width: number): number => Math.min(MOST_LIMIT, Math.round(ESCAPE_MOST + MOST_PER_DOUBLING * Math.log2(WHOLE_VIEW.w / width)));

/** how many times a window is an enlargement of the whole plane */
export const timesOf = (view: View): number => WHOLE_VIEW.w / view.w;

// --- the small copies and their threads ---

export type Thread = { name: "axis" | "up" | "down"; copy: C; path: C[] };

const conjugate = (c: C): C => [c[0], -c[1]];

/** the middle of the small copy at the top of the set, over the bud of 3, that of the copy on the axis, and the end of the circle where the axis thread ends */
const COPY_UP: C = centreNear([-0.156, 1.032], 4);
const COPY_ON_AXIS: C = centreNear([MINI_C[0], MINI_C[1]], 3);
const CIRCLE_END: C = [-1.25, 0];

const TIP = antennaOf(3).tip;

/**
 * the three small copies of the set that the page names and the line of each thread to the body: the copy on the axis along the axis to the circle, the copy over the bud of 3 by the
 * point where that bud's spokes meet to the bud, and its mirror image under the axis
 */
export const THREADS: Thread[] = [
  { name: "axis", copy: COPY_ON_AXIS, path: [COPY_ON_AXIS, CIRCLE_END] },
  { name: "up", copy: COPY_UP, path: [COPY_UP, TIP, BUDS[0].centre] },
  { name: "down", copy: conjugate(COPY_UP), path: [conjugate(COPY_UP), conjugate(TIP), BUDS[1].centre] },
];

// --- the axis of dimension of step `dim` ---

/** the dimensions of the four figures on the axis: the circle, the Koch curve, the cluster of the chapter on growth (about 1.7 there), and the boundary of the set */
export const DIMENSIONS = { circle: 1, koch: FIGURE_DIMS.koch, cluster: 1.7, boundary: BOUNDARY_DIMENSION } as const;
