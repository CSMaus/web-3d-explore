import { C_AT } from "@/scenes/fractals/juliaKit";
import { C_RANGE } from "@/scenes/fractals/mandelbrotActs";
import type { ActRange } from "@/scenes/fractals/mandelbrotActs";
import { COPY_STEPS, DEEP_STEPS } from "@/systems/mandelbrotMap";
import type { C } from "@/systems/complex";

/**
 * the acts of the second half of the page on the Mandelbrot set (steps 11 to 21), one for each action of a step, named like the step: the point that is led along the axis over the
 * set and the map (`doubling`), the two buttons of the enlargements (`copy`, `deep`) and the point c that is dragged over the plane with the set of Julia beside it (`juliaRe`,
 * `juliaIm`). `start` is the value the step enters with; the page reads the table to build its controls and its drags, and the scene takes the starting values from `SECOND_START`
 */

/** the stretch of the axis the point of step `doubling` is led along: from the end of the set on the left to its end on the right */
export const AXIS_RANGE = { min: -2, max: 0.25 } as const;

/** where the point of step `julia` starts: in the heart, where the set of Julia is a crumpled circle, one piece */
export const JULIA_START: C = [C_AT.crumpled[0], C_AT.crumpled[1]];

export const ACT_RANGE_B = {
  /** step `doubling`: the number c the point stands at on the axis, started in the circle, where the map has two values */
  doubling: { min: AXIS_RANGE.min, max: AXIS_RANGE.max, step: 0.001, start: -1 },
  /** step `copy`: how many times the button "Увеличить" has been pressed, from 0 to the last window */
  copy: { min: 0, max: COPY_STEPS, step: 1, start: 0 },
  /** step `deep`: how many times it has been pressed, from 0 to eight */
  deep: { min: 0, max: DEEP_STEPS, step: 1, start: 0 },
  /** step `julia`: the number c dragged over the plane of values, its real part and its imaginary part */
  juliaRe: { min: C_RANGE.xMin, max: C_RANGE.xMax, step: 0.001, start: JULIA_START[0] },
  juliaIm: { min: C_RANGE.yMin, max: C_RANGE.yMax, step: 0.001, start: JULIA_START[1] },
} as const satisfies Record<string, ActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act of the second half */
export const SECOND_START: Record<string, number> = Object.fromEntries(Object.entries(ACT_RANGE_B).map(([name, range]) => [name, range.start]));

/** what each action of the second half is, and how the page reads it from the pointer: the point of `doubling` slides along the axis, the one of `julia` goes anywhere on the plane */
export const ACTION_B = {
  doubling: { step: "doubling", kind: "slide", acts: ["doubling"] },
  copy: { step: "copy", kind: "button", acts: ["copy"] },
  deep: { step: "deep", kind: "button", acts: ["deep"] },
  julia: { step: "julia", kind: "drag", acts: ["juliaRe", "juliaIm"] },
} as const;

const held = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** the number c on the axis nearest to a number: the point of step `doubling` is held to the stretch of the axis the set lies on */
export const heldOnAxis = (c: number): number => held(c, AXIS_RANGE.min, AXIS_RANGE.max);

/** the number c on the plane nearest to a pair of numbers: the point of step `julia` leaves the set, never the plane */
export const heldInPlane = (c: C): C => [held(c[0], C_RANGE.xMin, C_RANGE.xMax), held(c[1], C_RANGE.yMin, C_RANGE.yMax)];
