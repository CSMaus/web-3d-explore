import { fromDegrees, holdDisc } from "@/systems/complex";
import type { C } from "@/systems/complex";

/**
 * the acts of the page on iteration on the plane that the first ten steps hold, one for each value a reader sets, named after their step. a slider, a button
 * or a dragged point of the page sets the value of an act between `min` and `max` in steps of `step`; `start` is the value the step enters with. the page reads the
 * tables to build its controls and to wire its drags, so the steps of the second half add their own tables in their own file
 */
export type ActRange = { min: number; max: number; step: number; start: number };

/** the range of the two planes of the first ten steps: the plane of `plane` and `add`, which holds 3 + 2i and a sum of two points, and the plane of the steps `polar` to `inside` */
export const SUM_PLANE = { xMin: -1, xMax: 7, yMin: -1, yMax: 3.5 } as const;
export const UNIT_PLANE = { xMin: -3.5, xMax: 3.5, yMin: -2, yMax: 2 } as const;
/** the plane of the step `i`: a wide strip, so on a phone, where three rows of a record stand under it, the plane still takes the whole width */
export const I_PLANE = { xMin: -2.9, xMax: 2.9, yMin: -1.25, yMax: 1.25 } as const;
/** the plane of the step `orbit`: the four points of the orbit stand within a unit of the centre, so the plane is drawn close and their places are told apart */
export const ORBIT_PLANE = { xMin: -1.7, xMax: 1.7, yMin: -0.85, yMax: 0.85 } as const;

/** the points the steps start with, as numbers on their plane */
export const START = {
  /** step `add`: the two points whose sum is shown */
  addA: [3, 1] as C,
  addB: [1, 2] as C,
  /** step `polar`: a point at distance 1.3 and angle 55 degrees */
  polar: fromDegrees(1.3, 55),
  /** step `multiply`: distance 1.5 at 30 degrees and distance 1.2 at 50 degrees, so the product is distance 1.8 at 80 degrees */
  mulA: fromDegrees(1.5, 30),
  mulB: fromDegrees(1.2, 50),
  /** steps `square` and `orbit`: distance 0.9 at 30 degrees */
  square: fromDegrees(0.9, 30),
  /** step `inside`: a start so near the circle that its orbit keeps eight points apart before they run together at the centre */
  inside: fromDegrees(0.988, 20),
  /** step `line`: where the start stands on the line of numbers */
  line: 0.8,
};

/** the start of step `inside` is held this far from the centre: nearer than 1, as the step says */
export const INSIDE_LIMIT = 0.99;

const across = (plane: { xMin: number; xMax: number }, at: number) => ({ min: plane.xMin, max: plane.xMax, step: 0.01, start: at });
const up = (plane: { yMin: number; yMax: number }, at: number) => ({ min: plane.yMin, max: plane.yMax, step: 0.01, start: at });

export const ACT_RANGE = {
  /** step `line`: the start on the line of numbers from -2 to 2 */
  line: { min: -2, max: 2, step: 0.01, start: START.line },
  /** step `add`: the first point, across (to the right) and up; the second point, across and up */
  addAx: across(SUM_PLANE, START.addA[0]),
  addAy: up(SUM_PLANE, START.addA[1]),
  addBx: across(SUM_PLANE, START.addB[0]),
  addBy: up(SUM_PLANE, START.addB[1]),
  /** step `polar`: the point */
  polarX: across(UNIT_PLANE, START.polar[0]),
  polarY: up(UNIT_PLANE, START.polar[1]),
  /** step `multiply`: the two points */
  mulAx: across(UNIT_PLANE, START.mulA[0]),
  mulAy: up(UNIT_PLANE, START.mulA[1]),
  mulBx: across(UNIT_PLANE, START.mulB[0]),
  mulBy: up(UNIT_PLANE, START.mulB[1]),
  /** step `square`: the point */
  squareX: across(UNIT_PLANE, START.square[0]),
  squareY: up(UNIT_PLANE, START.square[1]),
  /** step `inside`: the start of the orbit, held inside the circle by the scene */
  insideX: across(UNIT_PLANE, START.inside[0]),
  insideY: up(UNIT_PLANE, START.inside[1]),
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = Object.fromEntries(Object.entries(ACT_RANGE).map(([name, range]) => [name, range.start])) as Record<FirstAct, number>;

/**
 * the points a reader drags, one row for each: the step, the plane, the two acts that hold the point (across, up) and how the point is held. a drag on the page presses
 * near the point (`dragOf` of the stage, reach 28 pixels), moves the two acts to the numbers of the pointer, and does not scroll the page. `hold` is how the scene holds
 * the point on the picture (`none` only the plane); the page sets the acts to the held numbers too, so the ring and the point stand together
 */
export type Drag = { step: string; plane: "sum" | "unit"; point: string; across: FirstAct; up: FirstAct; hold: "none" | "inside" };

export const DRAGS: Drag[] = [
  { step: "add", plane: "sum", point: "first", across: "addAx", up: "addAy", hold: "none" },
  { step: "add", plane: "sum", point: "second", across: "addBx", up: "addBy", hold: "none" },
  { step: "polar", plane: "unit", point: "point", across: "polarX", up: "polarY", hold: "none" },
  { step: "multiply", plane: "unit", point: "first", across: "mulAx", up: "mulAy", hold: "none" },
  { step: "multiply", plane: "unit", point: "second", across: "mulBx", up: "mulBy", hold: "none" },
  { step: "square", plane: "unit", point: "point", across: "squareX", up: "squareY", hold: "none" },
  { step: "inside", plane: "unit", point: "start", across: "insideX", up: "insideY", hold: "inside" },
];

/** the step `line` has one more drag, along a line of numbers: the act `line` is the number itself, held between -2 and 2 */
export const LINE_DRAG = { step: "line", act: "line" as FirstAct };

/** how a point is held, as a function of its numbers: the page and the scene use the same one */
export const HOLD: Record<Drag["hold"], (z: C) => C> = {
  none: (z) => z,
  inside: (z) => holdDisc(z, INSIDE_LIMIT),
};
