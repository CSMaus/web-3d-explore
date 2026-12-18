/**
 * the acts of the page on rewriting systems, one for each step that has an action, named like the step. a slider or a button of the page sets the value of the act
 * between `min` and `max` in steps of `step`; `start` is the value the step enters with; `kind` is the control. the label of each control is the one the table of labels
 * of the chapter names for it (the button that grows the thread, the button of the next letter, the button that rewrites, the slider of the angle); the page reads the tables
 * to build its controls. the first half of the chapter (steps 1 to 11) is here; the second half adds its own table in its own file
 */
export type ActRange = { min: number; max: number; step: number; start: number; kind: "button" | "slider" };

export const ACT_RANGE = {
  /** the button that rewrites the alga word once more: the passes so far; the step comes in at the first pass, the words A and AB in sight, and goes on to the word of 13 letters */
  grow: { min: 0, max: 5, step: 1, start: 1, kind: "button" },
  /** the button that makes the pen do one more letter of the word F+F--F+F: the letters done so far; the step comes in with the first letter done and lit */
  read: { min: 0, max: 8, step: 1, start: 1, kind: "button" },
  /** the button that rewrites the word of the Koch curve once more: the passes so far */
  pass: { min: 0, max: 3, step: 1, start: 0, kind: "button" },
  /** the slider of the turn of the pen, in degrees, over the word of the third pass */
  angle: { min: 30, max: 90, step: 1, start: 60, kind: "slider" },
  /** the button that rewrites the word F--F--F once more: the passes so far, from the triangle to the snowflake */
  snow: { min: 0, max: 3, step: 1, start: 0, kind: "button" },
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  grow: ACT_RANGE.grow.start,
  read: ACT_RANGE.read.start,
  pass: ACT_RANGE.pass.start,
  angle: ACT_RANGE.angle.start,
  snow: ACT_RANGE.snow.start,
};
