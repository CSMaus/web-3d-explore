/**
 * the maths of the chapter on the derivative: every rule of the data table, in metres and seconds.
 * the way of a car is what its odometer shows; the height of a road is what the road measures.
 */

/** metres a second of the steady car and of the fast car */
export const STEADY_RATE = 20;
export const FAST_RATE = 30;

/** the braking car: start speed, the drop of speed each second, the moment it stands */
export const BRAKE_START = 20;
export const BRAKE_DROP = 5;
export const BRAKE_STOP = 4;

/** the speeding-up car: the gain of speed each second */
export const SPEEDUP_GAIN = 3;

/** the even climb: metres of height for metres along */
export const CLIMB_RISE = 10;
export const CLIMB_RUN = 100;

/** the divisor of the hill: height is x times x over this */
export const HILL_DIVISOR = 2000;

/** the ball: speed before and after the hit, metres a second, down is minus */
export const BALL_BEFORE = -3;
export const BALL_AFTER = 3;

/** the gaps after and before a moment, in seconds, and in metres on the hill */
export const GAPS_SECONDS = [1, 0.1, 0.01] as const;
export const GAPS_METRES = [100, 10, 1] as const;

/** the pieces of time of the sums, in seconds */
export const PIECES = [1, 0.5, 0.25] as const;

/** the pieces of the speed step: the first two are written in the table, the third is the next halving */
export const ACCEL_PIECES = [1, 0.5, 0.25] as const;

/** the way of a car that keeps one speed, from the start to a moment */
export function steadyWay(rate: number, t: number): number {
  return rate * t;
}

/** the speed of the braking car at a moment */
export function brakeSpeed(t: number): number {
  return BRAKE_START - BRAKE_DROP * t;
}

/** the way of the braking car from the start to a moment: 20 t minus 2.5 t t */
export function brakeWay(t: number): number {
  return BRAKE_START * t - ((BRAKE_DROP / 2) * t * t);
}

/** the speed of the speeding-up car at a moment */
export function speedupSpeed(t: number): number {
  return SPEEDUP_GAIN * t;
}

/** the change of a value over a gap, per second: the mean speed after a moment */
export function meanAfter(way: (t: number) => number, t: number, gap: number): number {
  return (way(t + gap) - way(t)) / gap;
}

/** the same for the gap that ends at the moment: the mean speed before it */
export function meanBefore(way: (t: number) => number, t: number, gap: number): number {
  return (way(t) - way(t - gap)) / gap;
}

/** the way added in a gap after a moment */
export function added(way: (t: number) => number, t: number, gap: number): number {
  return way(t + gap) - way(t);
}

/** the slope of the even climb */
export function climbSlope(): number {
  return CLIMB_RISE / CLIMB_RUN;
}

/** the height of the hill at a distance */
export function hillHeight(x: number): number {
  return (x * x) / HILL_DIVISOR;
}

/** the slope of the hill from a mark to the mark a gap ahead */
export function hillForward(x: number, gap: number): number {
  return meanAfter(hillHeight, x, gap);
}

/** the slope of the hill from the mark a gap behind to a mark */
export function hillBack(x: number, gap: number): number {
  return meanBefore(hillHeight, x, gap);
}

/** the sum of the way of the braking car with the speed taken at the start of each piece */
export function sumStart(piece: number): number {
  const count = Math.round(BRAKE_STOP / piece);
  let total = 0;
  for (let k = 0; k < count; k += 1) total += brakeSpeed(k * piece) * piece;
  return total;
}

/** the same with the speed taken at the end of each piece */
export function sumEnd(piece: number): number {
  const count = Math.round(BRAKE_STOP / piece);
  let total = 0;
  for (let k = 1; k <= count; k += 1) total += brakeSpeed(k * piece) * piece;
  return total;
}

/** the moment of the chapter that every picture looks at first, in seconds */
export const MOMENT = 2;

/** the ball thrown up: the speed it leaves with and the speed it loses each second, metres a second; it comes down at the moment `BALL_STOP` */
export const BALL_LAUNCH = 20;
export const BALL_LOSS = 10;
export const BALL_STOP = 4;

/** the height of the thrown ball: 20 t minus 5 t t */
export function throwHeight(t: number): number {
  return BALL_LAUNCH * t - (BALL_LOSS / 2) * t * t;
}

/** the derivative of the height of the thrown ball: 20 minus 10 t, down is minus */
export function throwSpeed(t: number): number {
  return BALL_LAUNCH - BALL_LOSS * t;
}

/** the length of the road over the hill, in metres */
export const HILL_LENGTH = 200;

/** the slope of the hill at a distance, the derivative of its height: the distance over 1000 */
export function hillSlope(x: number): number {
  return (2 * x) / HILL_DIVISOR;
}

/** the slope of the hill as a road sign writes it, in percent */
export function hillPercent(x: number): number {
  return Math.round(hillSlope(x) * 100);
}

/** the gaps of the slider of the step squeeze: its position is the number of tens the gap is divided by, so the middle of its way is 0.1 */
export const GAP_ORDERS = { min: 0, max: 2, step: 0.01 };

/** the length of the gap, in seconds, at a position of the slider: 1 at 0, 0.1 at 1, 0.01 at 2 */
export function gapOf(order: number): number {
  return Number((10 ** -order).toFixed(6));
}

/** the sides of the gap of the step squeeze: after the moment, and before it */
export const SIDE_AFTER = 0;
export const SIDE_BEFORE = 1;

/** the mean speed on the gap of a chosen side at the moment of the chapter */
export function meanOn(side: number, gap: number): number {
  return side === SIDE_BEFORE ? meanBefore(brakeWay, MOMENT, gap) : meanAfter(brakeWay, MOMENT, gap);
}

/** the products of the sums of the step back, one for each piece: the speed at the start of the piece times its length */
export function sumTerms(piece: number): number[] {
  return Array.from({ length: Math.round(BRAKE_STOP / piece) }, (_, k) => brakeSpeed(k * piece) * piece);
}

/** the step ids of the chapter on the derivative, in order: twelve steps */
export const CHAPTER_IDS = ["ask", "average", "squeeze", "limit", "derivative", "tangent", "function", "sign", "slope", "second", "back", "next"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

/** the step ids of the chapter before it was rebuilt, in order: 28 steps. only the tasks file of the texts and its tests read them now */
export const STEP_IDS = [
  "dials", "cover", "kmh", "letters", "function", "graph", "faster", "brake", "ask", "delta",
  "zero", "shorter", "before", "squeeze", "limit", "derivative", "again", "every", "tangent", "notations",
  "accel", "three", "slope", "hill", "corner", "back", "sums", "next",
] as const;
export type StepId = (typeof STEP_IDS)[number];

/** the calc lines on the picture of each step, exactly as the table of the chapter writes them */
export const CALC: Record<StepId, readonly string[]> = {
  dials: [],
  cover: ["20 ÷ 1 = 20", "40 ÷ 2 = 20"],
  kmh: ["60 × 60 = 3600", "20 × 3600 = 72 000", "72 000 ÷ 1000 = 72"],
  letters: [],
  function: [],
  graph: ["20 ÷ 1 = 20"],
  faster: ["30 ÷ 1 = 30"],
  brake: ["30 − 17.5 = 12.5", "37.5 − 30 = 7.5"],
  ask: ["30 ÷ 2 = 15"],
  delta: ["37.5 − 30 = 7.5", "3 − 2 = 1", "7.5 ÷ 1 = 7.5"],
  zero: ["0 ÷ 0 = ?"],
  shorter: ["0.975 × 10 = 9.75", "0.09975 × 100 = 9.975"],
  before: ["30 − 17.5 = 12.5"],
  squeeze: [],
  limit: [],
  derivative: [],
  again: [],
  every: [],
  tangent: [],
  notations: [],
  accel: ["15 − 20 = −5", "17.5 − 20 = −2.5", "−2.5 × 2 = −5"],
  three: ["3 − 0 = 3", "6 − 3 = 3"],
  slope: ["10 ÷ 100 = 0.1"],
  hill: [],
  corner: [],
  back: ["20 × 4 = 80"],
  sums: ["20 + 15 + 10 + 5 = 50", "15 + 10 + 5 + 0 = 30"],
  next: [],
};
