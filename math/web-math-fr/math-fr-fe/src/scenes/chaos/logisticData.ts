import { SEED, logistic, orbit, period } from "@/systems/maps";

/**
 * the numbers of the page on the logistic map, worked out from the rule `systems/maps` gives: the next share is r times x times 1 - x. the settings the
 * reader can choose, the chain of the step repeat, the values a setting settles on, and the two ponds of the step twin
 */

/** the settings the texts name: the one that settles, the one with two values, the one with four, the one that never repeats */
export const RS = [2.8, 3.2, 3.5, 3.7];
export const [CALM, TWO_R, FOUR_R, CHAOS_R] = RS;
/** the share of the pond at the start, and the gap between the two ponds of the last steps */
export const START = 0.2;
export const TWIN = 1e-6;
/** the pond can feed this many fish */
export const FISH = 1000;
/** the pond of the first step runs the rule at the chaotic setting from this start, for this many years */
export const MAY_START = 0.3;
export const MAY_YEARS = 6;
/** the presses of the button of the step repeat, the press from which the level is marked, and the press the step starts at */
export const MOST_PRESSES = 8;
export const LEVEL_FROM = 4;
export const PRESSES_AT_START = 4;
/** the years the runs are drawn over: the chain of the step repeat, and the runs of the setting steps and of the twin step */
export const YEARS_CHAIN = 8;
export const YEARS_RUN = 40;
/** two shares count as far apart when they differ by more than this */
export const APART = 0.05;
/** the setting the reader sets with the slider: its range and step */
export const R_RANGE = { min: 2.8, max: 3.9, step: 0.1 };
// a cycle is found as the page finds it: after this many years of settling, over this many years
const SETTLE_YEARS = 6000;
const SAMPLE_YEARS = 400;
// the decimals a setting is told apart by, in the key of the cache of its cycle
const KEY_DIGITS = 3;
// a cycle of up to this many values has its numbers written
export const NUMBERED = 4;

/** the chain of the step repeat from the start of the page, by the rule at the setting that settles */
export const chainOf = (count = MOST_PRESSES + 1): Float64Array => orbit(logistic(CALM), START, count);
export const CHAIN = chainOf();
/** the value the chain closes in on: the one the rule leaves unchanged */
export const REST = 1 - 1 / CALM;

/** `count` years of the rule at a setting from a start */
export const seriesOf = (r: number, x0: number, count = YEARS_RUN + 1): Float64Array => orbit(logistic(r), x0, count);

const cycles = new Map<string, number[]>();
/** the values the share settles on at a setting, sorted, found as the page finds them; none when it never repeats */
export function cycleOf(r: number): number[] {
  const key = r.toFixed(KEY_DIGITS);
  const known = cycles.get(key);
  if (known) return known;
  const settled = orbit(logistic(Number(key)), SEED, SAMPLE_YEARS, SETTLE_YEARS);
  const p = period(settled);
  const values = p ? Array.from(settled.subarray(0, p)).sort((a, b) => a - b) : [];
  cycles.set(key, values);
  return values;
}

/** the two ponds of the step twin: the same rule at the chaotic setting from two starts that differ by `TWIN` */
export const TWIN_START = START + TWIN;
export const TWIN_A = seriesOf(CHAOS_R, START);
export const TWIN_B = seriesOf(CHAOS_R, TWIN_START);

/** the first year at which the second share stands further than `APART` from the first */
export function apartAt(): number {
  for (let k = 0; k <= YEARS_RUN; k += 1) if (Math.abs(TWIN_A[k] - TWIN_B[k]) > APART) return k;
  return YEARS_RUN;
}

/** the powers of ten the graph of the gap between the two ponds stands on: the lowest is the power of the gap at the start, the highest is a gap as large as the share */
export const GAP_LOW = Math.round(Math.log10(TWIN));
export const GAP_HIGH = 0;
// a gap within this share of a power of ten counts as that power, so the rounding of the sums never drops it to the one below
const GAP_TOLERANCE = 1e-9;

/** the power of ten the gap between the two ponds has reached by the year `k`: the largest gap so far, rounded down to a power of ten */
export function gapPowerAt(k: number): number {
  let largest = 0;
  for (let year = 0; year <= Math.min(YEARS_RUN, Math.max(0, Math.floor(k))); year += 1) largest = Math.max(largest, Math.abs(TWIN_A[year] - TWIN_B[year]));
  return Math.min(GAP_HIGH, Math.max(GAP_LOW, Math.floor(Math.log10(largest) + GAP_TOLERANCE)));
}

/** the first year each power of ten above the lowest is reached: the stairs of the graph of the gap stand at these years, in the order of the powers */
export const GAP_STAIRS: { power: number; year: number }[] = Array.from({ length: GAP_HIGH - GAP_LOW }, (_, i) => GAP_LOW + 1 + i).flatMap((power) => {
  for (let k = 0; k <= YEARS_RUN; k += 1) if (gapPowerAt(k) >= power) return [{ power, year: k }];
  return [];
});

/** the counts of the pond of the first step, year by year, and the numbers the rule gives on the step nature */
export const MAY_RUN = seriesOf(CHAOS_R, MAY_START, MAY_YEARS);
export const RULE_RUN = seriesOf(CHAOS_R, START, MAY_YEARS);
