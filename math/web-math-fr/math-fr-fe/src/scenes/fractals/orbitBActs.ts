import { UNIT_PLANE } from "@/scenes/fractals/orbitActs";
import type { ActRange } from "@/scenes/fractals/orbitActs";
import { abs, fromDegrees, holdCircle, holdDisc, scale } from "@/systems/complex";
import type { C } from "@/systems/complex";

/**
 * the acts of the second half of the page on iteration on the plane (steps outside to paint), one for each value a reader sets, named after their step: the start that is
 * dragged outside the circle, on it, the point z of the full step and the start of the step of the outcome (each two acts, across and up), the button of the doubling of
 * the angles, and the switch of the number c of the last step. the page reads this table with the one of `orbitActs.ts` to wire its drags and its controls
 */

/** the planes of the second half: the plane of the first half for the steps that go on with it, a square for the two points that are one degree apart, a wider one for the circle of radius 2, and the one the filled plane is painted on */
export { UNIT_PLANE };
// the right end is far enough beyond the circle that the name of the horizontal axis, which stands at that end, keeps clear of it
export const APART_PLANE = { xMin: -1.5, xMax: 2.4, yMin: -1.5, yMax: 1.5 } as const;
export const TWO_PLANE = { xMin: -4.2, xMax: 4.2, yMin: -2.4, yMax: 2.4 } as const;
// the filled plane is as wide as the figure and its picture allow, so on a wide stage it takes more than half the width of the picture
export const PAINT_PLANE = { xMin: -2.1, xMax: 2.1, yMin: -1.25, yMax: 1.25 } as const;
/** the plane of the step `fate`: the orbit of a start stays within a unit and a half of the centre, so the plane is drawn closer than the first half's, and the points of the orbit stand apart */
export const CLOSE_PLANE = { xMin: -2.1, xMax: 2.1, yMin: -1.2, yMax: 1.2 } as const;
/** the plane of the step `border`: nearly square, so the disc of the starts that stay is large enough on a phone to hold its name */
export const BORDER_PLANE = { xMin: -1.6, xMax: 1.6, yMin: -1.5, yMax: 1.5 } as const;
/** the plane of the step `cycle`: a strip with the origin and the point -1 and room for the two arrows between them, wide enough to take the whole width on a phone with three rows under it */
export const CYCLE_PLANE = { xMin: -2.2, xMax: 1.4, yMin: -0.8, yMax: 0.8 } as const;
/** the plane of one of the three small pictures of the step `count`: square, and wide enough for the circle of radius 2 */
export const SMALL_PLANES = [0, 1, 2].map(() => ({ xMin: -2.4, xMax: 2.4, yMin: -2.4, yMax: 2.4 }) as const);

/** the numbers c of the chapter: the one of the steps `addc`, `fate`, `two`, `count` and the second choice of `paint`; the one of `cycle`; and the first choice of `paint` */
export const C_FATE: C = [-0.5, 0.5];
export const C_CYCLE: C = [-1, 0];
export const C_ZERO: C = [0, 0];

/** the starting points of the second half */
export const START_B = {
  /** step `outside`: distance 1.15 at 30 degrees, so its orbit has three points in the plane and then leaves it */
  outside: fromDegrees(1.15, 30),
  /** step `on`: on the circle at 75 degrees, so its points stand well apart and off the axes: 150, 300, 240, 120 */
  on: fromDegrees(1, 75),
  /** step `addc`: the point z */
  addc: [0.2, 0.95] as C,
  /** step `fate`: a start whose orbit stays near the centre */
  fate: [-0.3, 0.2] as C,
};

/** the start of step `outside` is held beyond the circle, the point z of step `addc` within this distance of the centre, so z squared plus c stays on the plane */
export const OUTSIDE_LIMIT = 1.01;
export const ADDC_LIMIT = 1.15;

const across = (plane: { xMin: number; xMax: number }, at: number): ActRange => ({ min: plane.xMin, max: plane.xMax, step: 0.01, start: at });
const up = (plane: { yMin: number; yMax: number }, at: number): ActRange => ({ min: plane.yMin, max: plane.yMax, step: 0.01, start: at });

export const ACT_RANGE_B = {
  /** step `outside`: the start of the orbit, held outside the circle by the scene */
  outsideX: across(UNIT_PLANE, START_B.outside[0]),
  outsideY: up(UNIT_PLANE, START_B.outside[1]),
  /** step `on`: the start of the orbit, held on the circle by the scene */
  onX: across(UNIT_PLANE, START_B.on[0]),
  onY: up(UNIT_PLANE, START_B.on[1]),
  /** step `apart`: the button "one more step": how many times both points have been squared, from 0 to 5 */
  apart: { min: 0, max: 5, step: 1, start: 0 },
  /** step `addc`: the point z */
  addcX: across(UNIT_PLANE, START_B.addc[0]),
  addcY: up(UNIT_PLANE, START_B.addc[1]),
  /** step `fate`: the start of the orbit for c = -0,5 + 0,5i */
  fateX: across(CLOSE_PLANE, START_B.fate[0]),
  fateY: up(CLOSE_PLANE, START_B.fate[1]),
  /** step `paint`: the switch of c, 0 for c = 0 and 1 for c = -0,5 + 0,5i */
  paint: { min: 0, max: 1, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act of the second half */
export const SECOND_START: Record<string, number> = Object.fromEntries(Object.entries(ACT_RANGE_B).map(([name, range]) => [name, range.start]));

/** a start held outside a circle: a point within it is pushed out along its ray, the centre onto the axis */
export const holdOutside = (z: C, radius: number): C => {
  const r = abs(z);
  if (r >= radius) return z;
  return r === 0 ? [radius, 0] : scale(z, radius / r);
};

/** how a dragged point of the second half is held, as a function of its numbers: the page and the scene use the same one */
export const HOLD_B = {
  none: (z: C): C => z,
  outside: (z: C): C => holdOutside(z, OUTSIDE_LIMIT),
  circle: (z: C): C => holdCircle(z, 1),
  disc: (z: C): C => holdDisc(z, ADDC_LIMIT),
} as const;

/** the points a reader drags in the second half: the step, the plane, the two acts of the point (across, up) and how it is held; read as the rows of `DRAGS` of the first half are */
export type DragB = { step: string; plane: "unit" | "close"; point: string; across: SecondAct; up: SecondAct; hold: keyof typeof HOLD_B };

export const DRAGS_B: DragB[] = [
  { step: "outside", plane: "unit", point: "start", across: "outsideX", up: "outsideY", hold: "outside" },
  { step: "on", plane: "unit", point: "start", across: "onX", up: "onY", hold: "circle" },
  { step: "addc", plane: "unit", point: "z", across: "addcX", up: "addcY", hold: "disc" },
  { step: "fate", plane: "close", point: "start", across: "fateX", up: "fateY", hold: "none" },
];
