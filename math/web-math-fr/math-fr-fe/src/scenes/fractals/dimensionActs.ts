import { TRY_FROM, TRY_STEP, TRY_TO, ZOOMS } from "@/systems/dimension";
import { BOX_HALVINGS } from "@/systems/dimensionBoxes";

/**
 * the acts of the page on dimension, one for each step that has an action, named like the step: the switch of the enlargement (check), the slider of the power D (try), the pick
 * of a figure on the axis (scale), and the button that halves the cells (finer, and test on the Koch curve). a slider, a switch or a button of the page sets the value of the act
 * between `min` and `max` in steps of `step`; `start` is the value the step enters with. the page reads the table to build its controls
 */
export type ActRange = { min: number; max: number; step: number; start: number };

export const ACT_RANGE = {
  /** the switch of the enlargement of step 6: 2, 3 or 4 times; the numbers of copies of the three figures follow it */
  check: { min: ZOOMS[0], max: ZOOMS[ZOOMS.length - 1], step: 1, start: 3 },
  /** the slider of the power D of step 8, from 1 to 2 in hundredths; the value of `3 ^ D` and its place on the number line follow it */
  try: { min: TRY_FROM, max: TRY_TO, step: TRY_STEP, start: TRY_FROM },
  /** the figure picked on the axis of step 13: the index of its mark, 0 the point, 1 the Cantor dust, 2 the segment, 3 the Koch curve, 4 the Sierpinski triangle, 5 the square */
  scale: { min: 0, max: 5, step: 1, start: 3 },
  /** the button of step 15 that halves the cells: the number of times they have been halved, up to four */
  finer: { min: 0, max: BOX_HALVINGS, step: 1, start: 0 },
  /** the same button on the Koch curve of step 18 */
  test: { min: 0, max: BOX_HALVINGS, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type ActName = keyof typeof ACT_RANGE;
export type FirstAct = ActName;

/** the starting value of each act */
export const ACT_START: Record<ActName, number> = {
  check: ACT_RANGE.check.start,
  try: ACT_RANGE.try.start,
  scale: ACT_RANGE.scale.start,
  finer: ACT_RANGE.finer.start,
  test: ACT_RANGE.test.start,
};
