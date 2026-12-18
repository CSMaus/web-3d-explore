import type { ActRange } from "@/scenes/fractals/ifsActs";
import { POINTS_PER_UNIT } from "@/scenes/fractals/ifsKit";
import { FERN, FERN_POINTS } from "@/systems/ifs";
import type { Affine } from "@/systems/ifs";

/**
 * the acts of the second half of the page on iterated function systems (steps 12 to 22), one for each step that has an action, named like the step (the step `general` has
 * two sliders: the turn, and the squeeze). a slider, a switch or a button of the page sets the value of the act between `min` and `max` in steps of `step`; `start` is the value
 * the step enters with. the first half has its own table in `ifsActs.ts`; the page reads both to build its controls
 */

/** the map the sliders of the step `general` make: the square squeezed unevenly, sheared by a fixed share, turned by `turn` degrees and shifted */
export const GENERAL_SIDE = 0.5;
export const GENERAL_SHEAR = 0.3;
export const GENERAL_SHIFT: [number, number] = [0.3, 0.2];

export function generalMap(turn: number, squeeze: number): Affine {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const [p, q, r] = [GENERAL_SIDE, GENERAL_SIDE * GENERAL_SHEAR, GENERAL_SIDE * (1 - squeeze)];
  return { a: cos * p, b: cos * q - sin * r, c: sin * p, d: sin * q + cos * r, e: GENERAL_SHIFT[0], f: GENERAL_SHIFT[1] };
}

/** the main map of the fern is a turn by an angle with one scale; its angle in degrees (worked out from its numbers) and its scale */
export const MAIN_MAP = FERN[1];
export const MAIN_SCALE = Math.hypot(MAIN_MAP.a, MAIN_MAP.c);
export const MAIN_TURN = (Math.atan2(MAIN_MAP.c, MAIN_MAP.a) * 180) / Math.PI;

/** the main map of the fern turned by `turn` degrees, its scale and its shift kept */
export const mainAt = (turn: number): Affine => {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return { a: MAIN_SCALE * cos, b: -MAIN_SCALE * sin, c: MAIN_SCALE * sin, d: MAIN_SCALE * cos, e: MAIN_MAP.e, f: MAIN_MAP.f };
};

/** how many hundreds of points the finished fern is made of: the end of the button that runs the game */
export const FERN_HUNDREDS = FERN_POINTS / POINTS_PER_UNIT;

export const ACT_RANGE_B = {
  /** the slider of the turn of the map of the step `general`, in degrees */
  general: { min: -45, max: 45, step: 1, start: 20 },
  /** the slider of the squeeze of the same map: 0 is none, 0,8 is a side five times shorter */
  generalSqueeze: { min: 0, max: 0.8, step: 0.05, start: 0.4 },
  /** the switch of the chances: 0 the chances of Barnsley, 1 equal chances */
  chance: { min: 0, max: 1, step: 1, start: 0 },
  /** the button that runs the game: the hundreds of points drawn, from none to the whole fern */
  grow: { min: 0, max: FERN_HUNDREDS, step: FERN_HUNDREDS, start: 0 },
  /** the slider of the turn of the main map, in degrees: it starts at the turn the fern has (rounded to a tenth) */
  tweak: { min: -10, max: 4, step: 0.1, start: Math.round(MAIN_TURN * 10) / 10 },
  /** the choice of the figure: the dragon, the curve of Levy, the tree */
  others: { min: 0, max: 2, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act */
export const SECOND_START: Record<SecondAct, number> = {
  general: ACT_RANGE_B.general.start,
  generalSqueeze: ACT_RANGE_B.generalSqueeze.start,
  chance: ACT_RANGE_B.chance.start,
  grow: ACT_RANGE_B.grow.start,
  tweak: ACT_RANGE_B.tweak.start,
  others: ACT_RANGE_B.others.start,
};
