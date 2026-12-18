import type { ActRange } from "@/scenes/fractals/dlaActs";
import { COUNTS, RADIUS_FROM } from "@/systems/aggregate";

/**
 * the acts of the second half of the page on diffusion-limited aggregation (steps 11 to 20), one for each step that has an action, named like the step. a button, a slider
 * or a choice of the page sets the value of the act between `min` and `max` in steps of `step`; `start` is the value the step enters with; a button that goes to the end puts
 * the value at `max`. the first half has its own table in `dlaActs.ts`; the page reads both to build its controls
 */

/** the radii of the slider of step 14, in cells: from the one `aggregate.ts` starts at to the one the doubled circle still lies inside the cluster of 2000 at (a test holds it to `radiusRange`) */
export const RADIUS_TO = 14;
/** the frames of step 17: the branches the reader chooses between */
export const ZOOM_FRAMES = 5;

export const ACT_RANGE_B = {
  /** the button of step 11 that brings the cluster to 2000 particles: the particles in it, from the 100 of step 7 to 2000 */
  thousand: { min: COUNTS.hundred, max: COUNTS.thousand, step: 1, start: COUNTS.hundred },
  /** the slider of step 14: the radius of the small circle in cells, the large one has twice as much */
  mass: { min: RADIUS_FROM, max: RADIUS_TO, step: 1, start: 10 },
  /** the button of step 16 that throws the dice again: 0 is the cluster of before, 1 is the new one grown beside it */
  reseed: { min: 0, max: 1, step: 1, start: 0 },
  /** the choice of the branch of step 17 that the frame stands on, from 0 to the last one */
  zoom: { min: 0, max: ZOOM_FRAMES - 1, step: 1, start: 0 },
  /** the button of step 19 that grows the two clusters, the one of walking particles and the one of particles that fly straight: 0 is the start, 1 is both of 2000 */
  straight: { min: 0, max: 1, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act */
export const SECOND_START: Record<SecondAct, number> = {
  thousand: ACT_RANGE_B.thousand.start,
  mass: ACT_RANGE_B.mass.start,
  reseed: ACT_RANGE_B.reseed.start,
  zoom: ACT_RANGE_B.zoom.start,
  straight: ACT_RANGE_B.straight.start,
};
