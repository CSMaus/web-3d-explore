import { SETTLED } from "@/systems/breakdown";

/**
 * the acts of the page on dielectric breakdown, one for each step that has an action, named like the step. a button or a switch of the page sets the value of the act between
 * `min` and `max` in steps of `step`; `start` is the value the step enters with. the page reads the table to build its controls. the first ten steps have two acts; the second
 * half of the chapter adds its own in `lichtenbergB.ts`, with their starting values in `SECOND_START`
 */
export type ActRange = { min: number; max: number; step: number; start: number };

/** the rounds of averaging one press of the button of step `average` makes */
export const ROUNDS_PER_PRESS = 3;
/** the draws of the lottery the button of step `lottery` can make before it starts again */
export const DRAWS = 12;

export const ACT_RANGE = {
  /** the button that runs rounds of averaging: the rounds made so far, from none to the count after which the numbers stop changing */
  average: { min: 0, max: Math.ceil(SETTLED / ROUNDS_PER_PRESS) * ROUNDS_PER_PRESS, step: ROUNDS_PER_PRESS, start: 0 },
  /** the button that draws the lottery: the draws made so far; the pointer stands at the roll of the last one and the cell it picks is lit */
  lottery: { min: 0, max: DRAWS, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  average: ACT_RANGE.average.start,
  lottery: ACT_RANGE.lottery.start,
};
