import { dotsOf } from "@/scenes/chaos/diagram";
import { lazyOf } from "@/scenes/stage/prepare";
import { fineSplits, firstSplits, sweepOf } from "@/systems/doubling";
import { crossing, rossler } from "@/systems/flow";
import { SEED, bifurcation, logistic, logisticSlope, orbit } from "@/systems/maps";

/**
 * the numbers of the page on the bifurcations and the data its pictures are drawn from. the rule of the page is x becomes r x (1 - x); the map is r from R_LO to R_HI
 * in COLS columns, each column the values the share keeps after DISCARD years. every set of data is worked out when the step that needs it is prepared
 */
export const R_LO = 2.8;
export const R_HI = 4;
// the axis of r starts a little before the first column, so the first column stands clear of the axis
export const R_AXIS = 2.7;
export const COLS = 241;
export const ALL_COLS = COLS - 1;
export const NONE = -1;
const KEEP = 36;
const DISCARD = 1200;
export const R_STEP = (R_HI - R_LO) / (COLS - 1);
export const START = 0.2;
export const YEARS = 30;
// the years of the approach, which the column leaves out
export const APPROACH = 15;
export const DIGITS = 3;
// the share the rule settles on at r = 2.8
export const LEVEL = 1 - 1 / R_LO;
// the setting where the doublings run out
export const ACCUMULATION = 3.56995;
export const WINDOW_R = 3.83;
const WINDOW_SETTLE = 4000;
// the stripe round the window of 3 values, a little wider than the window itself
export const WINDOW_FROM = 3.822;
export const WINDOW_TO = 3.862;
// the settings the story stops at
export const R_THREE = 3;
export const R_SPLIT = 3.2;
export const R_FOUR = 3.5;
export const R_EIGHT = 3.56;
export const R_CHAOS = 3.7;
export const QUAD_RS = [R_LO, R_SPLIT, R_FOUR, R_CHAOS];
export const SPLITS = firstSplits(logistic, logisticSlope);
export const GAP_ONE = Number((SPLITS[1] - SPLITS[0]).toFixed(DIGITS));
export const GAP_TWO = Number((SPLITS[2] - SPLITS[1]).toFixed(DIGITS));
export const FEIGENBAUM = 4.669;
export const WINDOW_START = orbit(logistic(WINDOW_R), SEED, 1, WINDOW_SETTLE)[0];
// the number of copies of the shorter gap that stand under the longer one
export const SMALLS = Math.ceil(GAP_ONE / GAP_TWO);

// the range of the setting on each step that has a slider, and where it starts: the picture stands as the step ends, and the reader may go back along it
export const SLIDERS = {
  sweep: { min: R_LO, max: R_THREE, start: 2.9 },
  split: { min: R_LO, max: R_SPLIT, start: R_SPLIT },
  again: { min: R_THREE, max: R_EIGHT, start: R_EIGHT },
  chaos: { min: R_FOUR, max: R_HI, start: R_CHAOS },
} as const;
export const SLIDER_STEP = 0.01;

// the piece zoomed into: the settings and shares of the branch of the period 3 window
export const ZOOM_R: [number, number] = [3.82, 3.87];
export const ZOOM_V: [number, number] = [0.12, 0.31];
export const ZOOM_COLS = 201;
export const ZOOM_REACH = ZOOM_COLS - 1;
const ZOOM_KEEP = 120;
const ZOOM_DISCARD = 1500;

// the second system: the Rossler flow with c turned, x taken where the path crosses the plane y = 0 going up
const ROSS_A = 0.2;
const ROSS_B = 0.2;
export const C_LO = 2.4;
export const C_HI = 4.6;
const C_COLS = 121;
const C_STEP = 0.02;
const C_FIRST = 20000;
const C_SHORT = 3000;
const C_KEEP = 6000;
const C_HOLD = 2;
const C_PAD = 0.1;
const C_SPLITS = 3;
// the splits of the second system are looked for on a finer grid in c, over the stretch where they stand, with longer to settle in each column
const C_SPLIT_FROM = 2.6;
const C_SPLIT_TO = 4.3;
const C_FINE = 0.005;
const C_SHORT_FINE = 6000;
const C_KEEP_FINE = 4000;
const C_TOL_FINE = 0.001;

/** the dots of the map of the rule, of the piece of it that is zoomed into, and of the second system */
export const main = lazyOf(() => dotsOf(bifurcation(logistic, R_LO, R_HI, COLS, KEEP, DISCARD, SEED), 0, 1));
export const zoomed = lazyOf(() => dotsOf(bifurcation(logistic, ZOOM_R[0], ZOOM_R[1], ZOOM_COLS, ZOOM_KEEP, ZOOM_DISCARD, SEED), ZOOM_V[0], ZOOM_V[1]));
export const rossData = lazyOf(() => {
  const make = (c: number) => rossler(ROSS_A, ROSS_B, c);
  const pick = crossing(1, 0, 0);
  const columns = sweepOf(make, C_LO, C_HI, C_COLS, C_STEP, C_FIRST, C_SHORT, C_KEEP, pick);
  const values = columns.flatMap((c) => c.values);
  const lo = Math.min(...values) - C_PAD;
  const hi = Math.max(...values) + C_PAD;
  const times = { dt: C_STEP, first: C_FIRST, short: C_SHORT_FINE, keep: C_KEEP_FINE };
  const splits = fineSplits(make, C_SPLIT_FROM, C_SPLIT_TO, C_FINE, times, pick, C_TOL_FINE * (hi - lo), C_HOLD, C_SPLITS);
  return { dots: dotsOf(columns, lo, hi), splits };
});
export const rossDots = lazyOf(() => rossData().dots);
/** the c at which the Rossler diagram has 2, 4 and 8 values */
export const rossSplits = () => rossData().splits;

/** the column of the map a setting stands at, as a number that is whole at a column */
export const colOf = (r: number): number => (r - R_LO) / R_STEP;
