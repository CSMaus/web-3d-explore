/**
 * the acts of the page on diffusion-limited aggregation, one for each step that has an action, named like the step. a button or a slider of the page sets the value of the
 * act between `min` and `max` in steps of `step`; `start` is the value the step enters with; `buttons` are the amounts a button of the step adds to the value (the page
 * puts the value at `max` for a button that goes to the end). the page reads the table to build its controls. the first ten steps hold four acts, the second half adds its own
 */
export type ActRange = { min: number; max: number; step: number; start: number; buttons?: readonly number[] };

export const ACT_RANGE = {
  /** the button of step 4 that releases the first wandering particle: 0 is not released, 1 is released and its path is drawn */
  walk: { min: 0, max: 1, step: 1, start: 0 },
  /** the buttons of step 6, one more and ten more: the particles in the cluster, from the two of step 5 to 100 */
  more: { min: 2, max: 100, step: 1, start: 2, buttons: [1, 10] },
  /** the button of step 7 that brings the cluster to 100 particles: the particles in it, from 40 to 100 */
  hundred: { min: 40, max: 100, step: 1, start: 40 },
  /** the button of step 9 that releases the 500 trial particles: 0 is none, 1 is all of them */
  screen: { min: 0, max: 1, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  walk: ACT_RANGE.walk.start,
  more: ACT_RANGE.more.start,
  hundred: ACT_RANGE.hundred.start,
  screen: ACT_RANGE.screen.start,
};
