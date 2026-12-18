import type { ActRange } from "@/scenes/fractals/juliaActs";
import { C_AT } from "@/scenes/fractals/juliaKit";
import type { C } from "@/systems/escape";
import { TESTED_PER_PRESS } from "@/systems/juliaSets";

/**
 * the acts of the second half of the page on Julia sets (steps 11 to 20), one for each action of a step, named like the step that holds it: the button of the enlargement
 * of the dust (`dust`), the choice of c (`try`), the slider along the axis (`walk`), the point c that is dragged over the plane of the values and the marks it leaves
 * (`markRe`, `markIm`, `markN` and the places of the marks), and the button that tests more values (`more`). `start` is the value the step enters with; the page reads the
 * table to build its controls and the scene takes the starting values from `SECOND_START`
 */

/** the values of c the choice of the step `try` offers, in the order of the buttons: 0, -1, the rabbit and 0,3 */
export const TRY_CHOICES: C[] = [C_AT.circle, C_AT.two, C_AT.rabbit, C_AT.dust].map(([re, im]): C => [re, im]);

/** the plane of starts where the orbit of zero is followed: the circle of radius 2 stands in it with room round it, and room to the right of it for the name of the axis */
export const TEST_SPEC = { xMin: -2.4, xMax: 4.4, yMin: -2.4, yMax: 2.4 } as const;

/**
 * the plane of the values of c on the step where the point c is dragged: the window of the experiment, widened to the right, so that on a phone, where two planes stand one
 * under the other and each is small, the name of the horizontal axis at its right end keeps clear of the vertical axis
 */
export const MARK_SPEC = { xMin: -2, xMax: 2, yMin: -1.5, yMax: 1.5 } as const;

/**
 * the plane of starts on the steps that stand beside another plane (the orbit of zero, the plane of the values of c) on a phone, where each plane is small: the plane of
 * the first half with more room to the right, so the name of the horizontal axis at its right end keeps clear of the vertical axis
 */
export const STARTS_WIDE = { xMin: -1.8, xMax: 3, yMin: -1.8, yMax: 1.8 } as const;

/** the marks that the point c leaves on the plane of the values, the most kept at once: a new mark takes the place of the oldest */
export const MARK_SLOTS = 24;
/** a mark is laid when the point c has moved this far from the last one, in numbers */
export const MARK_GAP = 0.12;
/** the most presses of the button that tests more values */
export const MORE_MOST = 5;

/** the start of the point c on the plane of the values: the crumpled circle of the first half, whose figure is whole */
export const MARK_START: C = [-0.1, 0.1];

const slotsOf = (name: "Re" | "Im", window: { min: number; max: number }): Record<string, ActRange> =>
  Object.fromEntries(Array.from({ length: MARK_SLOTS }, (_, k) => [`mark${name}${k}`, { min: window.min, max: window.max, step: 0.01, start: 0 }]));

export const ACT_RANGE_B = {
  /** step `dust`: the button "Увеличить": how many times the frame has been halved, from 0 to 6 */
  dust: { min: 0, max: 6, step: 1, start: 0 },
  /** step `try`: the choice of c, the index of the value in `TRY_CHOICES` */
  try: { min: 0, max: TRY_CHOICES.length - 1, step: 1, start: 0 },
  /** step `walk`: the slider "Число c вдоль оси": c on the horizontal axis, from 0 to 0,4 */
  walk: { min: 0, max: 0.4, step: 0.01, start: 0 },
  /** step `mark`: the point c on the plane of the values, its number across and up */
  markRe: { min: MARK_SPEC.xMin, max: MARK_SPEC.xMax, step: 0.01, start: MARK_START[0] },
  markIm: { min: MARK_SPEC.yMin, max: MARK_SPEC.yMax, step: 0.01, start: MARK_START[1] },
  /** step `mark`: how many marks have been laid in all */
  markN: { min: 0, max: 100000, step: 1, start: 0 },
  /** step `mark`: the places of the marks, across and up, one pair for each slot */
  ...slotsOf("Re", { min: MARK_SPEC.xMin, max: MARK_SPEC.xMax }),
  ...slotsOf("Im", { min: MARK_SPEC.yMin, max: MARK_SPEC.yMax }),
  /** step `map`: the button "Испытать ещё 200 значений": how many times it has been pressed, from 0 to 5 */
  more: { min: 0, max: MORE_MOST, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act of the second half */
export const SECOND_START: Record<string, number> = Object.fromEntries(Object.entries(ACT_RANGE_B).map(([name, range]) => [name, range.start]));

/** the names of the acts of the places of the marks, in the order of the slots */
export const SLOT_ACTS: { re: string[]; im: string[] } = {
  re: Array.from({ length: MARK_SLOTS }, (_, k) => `markRe${k}`),
  im: Array.from({ length: MARK_SLOTS }, (_, k) => `markIm${k}`),
};

/** the acts of the step `mark`, which the plan names */
export const MARK_ACTS: string[] = ["markRe", "markIm", "markN", ...SLOT_ACTS.re, ...SLOT_ACTS.im];

/** the number of values of c that the plane shows after this many presses of the button: the first batch is shown on entry, each press adds one more */
export const testedAfter = (presses: number): number => TESTED_PER_PRESS * (1 + Math.round(presses));

/**
 * the values of the acts after the point c has moved to `to`: when it is farther than `MARK_GAP` from the last mark (or no mark is laid yet) a mark is laid at it, in the
 * next slot, the oldest slot being taken when all are full. what is laid is values, so a drag and a slider write the same marks, and a step entered again has none
 */
export function laidAt(values: Record<string, number>, to: C): Record<string, number> {
  const laid = Math.round(values.markN ?? 0);
  const last = (laid - 1) % MARK_SLOTS;
  const [re, im] = [values[SLOT_ACTS.re[Math.max(0, last)]] ?? 0, values[SLOT_ACTS.im[Math.max(0, last)]] ?? 0];
  const moved = laid === 0 || Math.hypot(to[0] - re, to[1] - im) > MARK_GAP;
  const own = { ...values, markRe: to[0], markIm: to[1] };
  if (!moved) return own;
  const slot = laid % MARK_SLOTS;
  return { ...own, markN: laid + 1, [SLOT_ACTS.re[slot]]: to[0], [SLOT_ACTS.im[slot]]: to[1] };
}

/** the values of c of the marks laid, in the order they were laid: the slots in use, the oldest first once the slots have been taken over */
export function marksOf(values: Record<string, number>): C[] {
  const laid = Math.round(values.markN ?? 0);
  const count = Math.min(laid, MARK_SLOTS);
  const first = laid > MARK_SLOTS ? laid % MARK_SLOTS : 0;
  return Array.from({ length: count }, (_, k): C => {
    const slot = (first + k) % MARK_SLOTS;
    return [values[SLOT_ACTS.re[slot]] ?? 0, values[SLOT_ACTS.im[slot]] ?? 0];
  });
}
