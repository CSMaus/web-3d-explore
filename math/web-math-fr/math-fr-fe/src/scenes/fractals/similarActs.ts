/**
 * the acts of the page on self-similarity, one for each step that has an action, named like the step (the third of step `part` has two: how many times the part has been
 * enlarged, and which third it is). a slider or a button of the page sets the value of the act between `min` and `max` in steps of `step`; `start` is the value the step
 * enters with. the page reads the table to build its controls
 */
export type ActRange = { min: number; max: number; step: number; start: number };

export const ACT_RANGE = {
  /** the switch of the length of the ruler: 0 is 200 km, 1 is 100 km, 2 is 50 km */
  ruler: { min: 0, max: 2, step: 1, start: 1 },
  /** the button that doubles the sides of the polygon: 0 is 6 sides, then 12, 24, 48 */
  circle: { min: 0, max: 3, step: 1, start: 0 },
  /** the button that enlarges the part of the circle in the frame: the number of enlargements */
  smooth: { min: 0, max: 4, step: 1, start: 0 },
  /** the button that enlarges the part of the coast in the frame: the number of enlargements */
  rough: { min: 0, max: 4, step: 1, start: 0 },
  /** the button that applies the rule to the four segments: 0 is the first step, 1 the second; the step comes in with the rule applied once, and the button shows it again */
  again: { min: 0, max: 1, step: 1, start: 1 },
  /** the button that applies the rule again and again: the step of the curve, from the second to the fifth */
  grow: { min: 2, max: 5, step: 1, start: 2 },
  /** the button that enlarges the third of the Koch curve in the frame by 3: the number of enlargements, the part laid over the whole after the first */
  part: { min: 0, max: 2, step: 1, start: 0 },
  /** the switch of the third of the Koch curve the frame stands on: 0 is the left third (copy 1), 1 the right third (copy 4) */
  partAt: { min: 0, max: 1, step: 1, start: 0 },
  /** the button that puts a Koch curve on each side of the triangle: the step of the snowflake, from none to the fifth; the step comes in at the first */
  snow: { min: 0, max: 5, step: 1, start: 1 },
  /** the button that cuts out the middles of the triangles: the step of the Sierpinski triangle, from none to the sixth */
  sieve: { min: 0, max: 6, step: 1, start: 0 },
  /** the button that throws out the middle thirds: the step of the Cantor dust, from none to the sixth; the step comes in at the first */
  dust: { min: 0, max: 6, step: 1, start: 1 },
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  ruler: ACT_RANGE.ruler.start,
  circle: ACT_RANGE.circle.start,
  smooth: ACT_RANGE.smooth.start,
  rough: ACT_RANGE.rough.start,
  again: ACT_RANGE.again.start,
  grow: ACT_RANGE.grow.start,
  part: ACT_RANGE.part.start,
  partAt: ACT_RANGE.partAt.start,
  snow: ACT_RANGE.snow.start,
  sieve: ACT_RANGE.sieve.start,
  dust: ACT_RANGE.dust.start,
};
