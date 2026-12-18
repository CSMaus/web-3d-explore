import { GRAB_PX } from "@/scenes/stage/drag";
import { budAt, holdInDisc, holdInHeart } from "@/systems/mandelbrotStory";
import type { C } from "@/systems/complex";

/**
 * the acts of the page on the Mandelbrot set, one for each action of a step of the first half, named like the step or like the number it sets. a slider, a button or the drag of a point
 * of the page sets the value of the act between `min` and `max` in steps of `step`; `start` is the value the step enters with. the page reads the table to build its controls and
 * its drags; the way each action is read from the pointer is in the table `ACTION` below. the acts of the second half are the second task's, in `mandelbrotB.ts` (`SECOND_START`)
 */
export type ActRange = { min: number; max: number; step: number; start: number };

/** the range of the plane of values of c that the picture shows (the real part across, the imaginary part up): the plane of chapter 8 (`VALUES_SPEC` of `juliaKit.ts`), the window of the experiment */
export const C_RANGE = { xMin: -2, xMax: 1, yMin: -1.5, yMax: 1.5 };

export const ACT_RANGE = {
  /** the button "check every point": 0 before it is pressed, 1 after; the colouring then goes down the plane row by row on its own */
  scan: { min: 0, max: 1, step: 1, start: 0 },
  /** the point c dragged inside the heart: its real part and its imaginary part */
  heartRe: { min: C_RANGE.xMin, max: C_RANGE.xMax, step: 0.001, start: -0.1 },
  heartIm: { min: C_RANGE.yMin, max: C_RANGE.yMax, step: 0.001, start: 0.4 },
  /** the point c dragged inside the circle on the left */
  discRe: { min: C_RANGE.xMin, max: C_RANGE.xMax, step: 0.001, start: -1 },
  discIm: { min: C_RANGE.yMin, max: C_RANGE.yMax, step: 0.001, start: 0.05 },
  /** the bud chosen by a press on it: its place in the list `BUDS` (3 up, 3 down, 4 up, 5 up) */
  bud: { min: 0, max: 3, step: 1, start: 0 },
  /** the switch of the bud whose spokes are counted: its number, 3, 4 or 5 */
  spokes: { min: 3, max: 5, step: 1, start: 3 },
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  scan: ACT_RANGE.scan.start,
  heartRe: ACT_RANGE.heartRe.start,
  heartIm: ACT_RANGE.heartIm.start,
  discRe: ACT_RANGE.discRe.start,
  discIm: ACT_RANGE.discIm.start,
  bud: ACT_RANGE.bud.start,
  spokes: ACT_RANGE.spokes.start,
};

/**
 * what each action of the first ten steps is, and how the page reads it from the pointer. the point of `heart` and of `disc` is taken within `GRAB_PX` pixels of it
 * (`dragOf` and `sheet.mover`) and, where the pointer goes beyond the part, held inside it by `hold`; a press on the plane of `buds` takes the nearest bud within the reach of a finger
 * (`pickBud`), which is larger than the bud itself on a phone; the plane keeps the page from scrolling while a point is held
 */
export const ACTION = {
  scan: { step: "scan", kind: "button", acts: ["scan"], set: "the button sets 1; the colouring goes down by itself" },
  heart: { step: "heart", kind: "drag", acts: ["heartRe", "heartIm"], hold: (c: C): C => holdInHeart(c) },
  disc: { step: "disc", kind: "drag", acts: ["discRe", "discIm"], hold: (c: C): C => holdInDisc(c) },
  buds: { step: "buds", kind: "press", acts: ["bud"] },
  spokes: { step: "spokes", kind: "switch", acts: ["spokes"] },
} as const;

/**
 * the bud under a press: `point` is the pointer in numbers of the plane, `pixelsPerUnit` how many pixels a unit of the plane takes on the screen. the reach is the width of a
 * fingertip (`GRAB_PX`), so a bud smaller than a finger is still taken; the answer is the place of the bud in the list, or -1
 */
export function pickBud(point: C, pixelsPerUnit: number): number {
  return budAt(point, GRAB_PX / pixelsPerUnit);
}
