/**
 * the maths of the chapter on the differential equation: the medicine in the blood, in units and hours.
 * the rule is dx/dt = -0.8 x: the speed of removal is 0.8 of the amount present, per hour
 */

/** the share of the amount present that the body removes in an hour */
export const RATE = 0.8;
/** the amount at the start, the amount of the second start of the step with the pieces, in units */
export const HIGH = 10;
export const LOW = 5;
/** the units an hour the drip adds */
export const DRIP = 4;

/** the pieces of time of the counts, in hours: a quarter of an hour and five minutes */
export const QUARTER = 0.25;
export const FIVE_MINUTES = 1 / 12;
export const HOUR = 1;
const MINUTES = 60;

/** the ids of the steps of the chapter, in order */
export const CHAPTER_IDS = ["dose", "equation", "naive", "quarters", "finer", "solution", "piece", "field", "starts", "half", "drip", "next"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

/** the speed of removal at an amount, per hour */
export const speedOf = (amount: number): number => RATE * amount;

/** the slope the equation gives at an amount: dx/dt = -0.8 x */
export const slopeOf = (amount: number): number => -RATE * amount;

/** the first forecast: the speed of the start kept for the whole hour, a straight line down from 10 */
export const guessAt = (t: number): number => HIGH - speedOf(HIGH) * t;

/** the amounts at the ends of the pieces of a count that takes the speed afresh every `piece` hours, from the start, for one hour */
export function walkOf(piece: number, start: number = HIGH): number[] {
  const count = Math.round(HOUR / piece);
  const out = [start];
  for (let i = 0; i < count; i += 1) out.push(out[i] + slopeOf(out[i]) * piece);
  return out;
}

/** the amounts after each quarter of an hour, and after each five minutes */
export const QUARTER_WALK = walkOf(QUARTER);
export const FIVE_WALK = walkOf(FIVE_MINUTES);

/** the solution from an amount: the limit of the broken lines as the pieces shorten */
export const solutionAt = (start: number, t: number): number => start * Math.exp(-RATE * t);

/** the amount after an hour: the end of the curve of the solution from 10 */
export const TRUE_HOUR = solutionAt(HIGH, HOUR);

/** the minutes in which the amount falls to half, whatever it was */
export const HALF_MINUTES = Math.round((Math.LN2 / RATE) * MINUTES);
/** the time in hours in which the amount falls to half */
export const HALF_HOURS = Math.LN2 / RATE;

/** the amount the drip holds: the income equals the loss there */
export const REST = DRIP / RATE;

/** the slope of the equation with the drip: dx/dt = 4 - 0.8 x */
export const dripSlope = (amount: number): number => DRIP - RATE * amount;

/** the solution of the equation with the drip from an amount */
export const dripAt = (start: number, t: number): number => REST + (start - REST) * Math.exp(-RATE * t);

/** the starts the curves of the drip step leave from */
export const DRIP_STARTS = [HIGH, 0, REST] as const;

/** the range of the start the reader picks, in units, and its step */
export const START_RANGE = { min: 1, max: 10, step: 0.5 };
/** the start the page opens with and the starts of the curves drawn pale on the step of the starts */
export const START_AT = 6;
export const PALE_STARTS = [2, 4, 8, HIGH] as const;
