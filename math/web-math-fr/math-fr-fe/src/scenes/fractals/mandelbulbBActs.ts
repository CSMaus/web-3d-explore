import type { ActRange } from "@/scenes/fractals/mandelbulbActs";
import { MARCH_STEPS } from "@/scenes/fractals/mandelbulbBRay";
import { ZOOM_MOST } from "@/systems/bulbBody";

/**
 * the acts of the second half of the page on the three-dimensional set (steps 11 to 20), one table for the page to build its controls from, as `mandelbulbActs.ts` is for the first
 * half. a slider or a button of the page sets the value of an act between `min` and `max` in steps of `step`; `start` is the value the step enters with.
 * `power`: the power n in the formula of the recipe (step `power`). `eight`: the power of the solid shown (step `eight`), with `eightFine`, which is 0 while the slider moves
 * (the picture is the coarse one) and 1 once it has rested. `folds`: the power whose folds are counted (step `folds`), with its own `foldsFine`. `march`: the steps taken along the
 * ray (step `march`). `zoom`: the enlargements asked for (step `zoom`), and `zoomShown`: the enlargement the picture beside the frame shows, which follows `zoom` a moment later,
 * so the page is not held by the drawing: until it catches up the picture shows the one before
 */
const POWERS = { min: 2, max: 12, step: 1, start: 8 } as const satisfies ActRange;
const FINE = { min: 0, max: 1, step: 1, start: 1 } as const satisfies ActRange;

export const ACT_RANGE_B = {
  power: POWERS,
  eight: POWERS,
  eightFine: FINE,
  folds: { min: 3, max: 9, step: 1, start: 8 },
  foldsFine: FINE,
  march: { min: 0, max: MARCH_STEPS, step: 1, start: 0 },
  zoom: { min: 0, max: ZOOM_MOST, step: 1, start: 0 },
  zoomShown: { min: 0, max: ZOOM_MOST, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act */
export const ACT_START_B: Record<SecondAct, number> = Object.fromEntries(Object.entries(ACT_RANGE_B).map(([name, range]) => [name, range.start])) as Record<SecondAct, number>;
