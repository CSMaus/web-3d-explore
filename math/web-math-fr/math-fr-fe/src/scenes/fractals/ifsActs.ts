/**
 * the acts of the first half of the page on iterated function systems, one for each step that has an action, named like the step (the step `any` has two: how many times
 * the three maps have been applied, and which start the reader chose). a button or a switch of the page sets the value of the act between `min` and `max` in steps of `step`;
 * `start` is the value the step enters with. the page reads the table to build its controls. the second half of the chapter adds its own acts in `ifsB.ts`
 */
export type ActRange = { min: number; max: number; step: number; start: number };

/** how many points the button `more many` and the button `more hundred` add, and the most points the game of the step `play` is played to */
export const MORE_FEW = 100;
export const MORE_MANY = 10000;
export const PLAY_MOST = 20100;

export const ACT_RANGE = {
  /** the button that applies all three maps to the square: how many times it has been pressed, from none to five */
  apply: { min: 0, max: 5, step: 1, start: 0 },
  /** the button that applies all three maps to the chosen start: how many times, from none to six */
  any: { min: 0, max: 6, step: 1, start: 0 },
  /** the switch of the start: 0 is the square, 1 the circle, 2 the letter */
  anyShape: { min: 0, max: 2, step: 1, start: 0 },
  /** the button that makes one more step of the two points: how many steps have been made, from none to three */
  shrink: { min: 0, max: 3, step: 1, start: 0 },
  /** the button that applies the three maps to the triangle itself: 0 before, 1 after */
  attractor: { min: 0, max: 1, step: 1, start: 0 },
  /** the button that throws the die: how many throws have been made, from none to thirty */
  game: { min: 0, max: 30, step: 1, start: 0 },
  /** the buttons that add 100 or 10 000 points: how many points the game has so far */
  play: { min: MORE_FEW, max: PLAY_MOST, step: MORE_FEW, start: MORE_FEW },
  /** the switch of the colouring: 0 by the last map thrown, 1 by the one before it */
  address: { min: 0, max: 1, step: 1, start: 0 },
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  apply: ACT_RANGE.apply.start,
  any: ACT_RANGE.any.start,
  anyShape: ACT_RANGE.anyShape.start,
  shrink: ACT_RANGE.shrink.start,
  attractor: ACT_RANGE.attractor.start,
  game: ACT_RANGE.game.start,
  play: ACT_RANGE.play.start,
  address: ACT_RANGE.address.start,
};
