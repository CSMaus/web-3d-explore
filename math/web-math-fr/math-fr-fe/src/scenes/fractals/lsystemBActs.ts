import type { ActRange } from "@/scenes/fractals/lsystemActs";

/**
 * the acts of the second half of the page on rewriting systems (steps 12 to 21), one for each step that has an action, named like the step: the button of the next
 * letter of the word with brackets, the button that rewrites the bush, the choice of the branch the frame stands on, the slider of the chance of the angle with the button
 * that draws three other plants, and the choice of the curve. the first half of the chapter has its own table in `lsystemActs.ts`; the page reads both to build its controls
 */
export type BActRange = ActRange | { min: number; max: number; step: number; start: number; kind: "choice" };

export const ACT_RANGE_B = {
  /** the button that makes the pen do one more letter of the word F[+F]F[-F]F: the letters done so far; the step comes in with the first letter done and lit */
  stack: { min: 0, max: 11, step: 1, start: 1, kind: "button" },
  /** the button that rewrites the bush once more: the passes so far, from the stem with two twigs to four passes */
  bush: { min: 0, max: 4, step: 1, start: 0, kind: "button" },
  /** the choice of the branch the frame stands on: the five parts of the bush of the third pass, in the order the pen draws them (stem, left twig, stem, right twig, stem) */
  self: { min: 0, max: 4, step: 1, start: 1, kind: "choice" },
  /** the slider of the share by which each turn of the pen may be wrong: from none to 0,6 */
  jitter: { min: 0, max: 0.6, step: 0.05, start: 0.2, kind: "slider" },
  /** the button that draws three other plants: the number of presses, each takes three new seeds */
  chance: { min: 0, max: 99, step: 1, start: 0, kind: "button" },
  /** the choice of the curve: the dragon, the Sierpinski arrowhead, the Gosper curve; the step comes in on the arrowhead, which its text names */
  curves: { min: 0, max: 2, step: 1, start: 1, kind: "choice" },
} as const satisfies Record<string, BActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act */
export const ACT_START_B: Record<SecondAct, number> = {
  stack: ACT_RANGE_B.stack.start,
  bush: ACT_RANGE_B.bush.start,
  self: ACT_RANGE_B.self.start,
  jitter: ACT_RANGE_B.jitter.start,
  chance: ACT_RANGE_B.chance.start,
  curves: ACT_RANGE_B.curves.start,
};
