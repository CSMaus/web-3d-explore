import { INK, MUTED, ONE, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { bigNumberOf, diagramOf, dotsOf, runItem, runOf } from "@/scenes/chaos/diagram";
import { NARROW_STAGE } from "@/scenes/kit";
import { HIDDEN, defineScene } from "@/scenes/stage/engine";
import { barOf, dotOf, frameOf, labelOf, numberOf, segmentOf } from "@/scenes/stage/items";
import type { Box } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Cue, Link, Pose, Read } from "@/scenes/stage/types";
import { crossing, rossler } from "@/systems/flow";
import { fineSplits, firstSplits, sweepOf } from "@/systems/doubling";
import { SEED, bifurcation, logistic, logisticSlope, orbit } from "@/systems/maps";

// the rule of the page: x becomes r x (1 - x). the diagram is r from R_LO to R_HI in COLS columns, each column the values the share keeps after DISCARD years
const R_LO = 2.8;
const R_HI = 4;
// the axis of r starts a little before the first column, so the first column stands clear of the axis
const R_AXIS = 2.7;
const COLS = 241;
const KEEP = 36;
const DISCARD = 1200;
const R_STEP = (R_HI - R_LO) / (COLS - 1);
const START = 0.2;
const YEARS = 30;
const APPROACH = 15;
const DIGITS = 3;
// the share the rule settles on at r = 2.8, and the setting where its doublings run out
const LEVEL = 1 - 1 / R_LO;
const ACCUMULATION = 3.56995;
const WINDOW_R = 3.83;
const WINDOW_SETTLE = 4000;
// the stripe round the window of 3 values, a little wider than the window itself
const WINDOW_FROM = 3.822;
const WINDOW_TO = 3.862;
// the settings the story stops at, and the pieces of the page it names
const R_THREE = 3;
const R_SPLIT = 3.2;
const R_FOUR = 3.5;
const R_EIGHT = 3.56;
const R_CHAOS = 3.7;
const QUAD_RS = [R_LO, R_SPLIT, R_FOUR, R_CHAOS];
const SPLITS = firstSplits(logistic, logisticSlope);
const GAP_ONE = Number((SPLITS[1] - SPLITS[0]).toFixed(DIGITS));
const GAP_TWO = Number((SPLITS[2] - SPLITS[1]).toFixed(DIGITS));
const WINDOW_START = orbit(logistic(WINDOW_R), SEED, 1, WINDOW_SETTLE)[0];

const NONE = -1;
const colOf = (r: number) => (r - R_LO) / R_STEP;
const ALL_COLS = COLS - 1;

// the piece zoomed into: the settings and shares of the branch of the period 3 window
const ZOOM_R: [number, number] = [3.82, 3.87];
const ZOOM_V: [number, number] = [0.12, 0.31];
const ZOOM_COLS = 201;
const ZOOM_KEEP = 120;
const ZOOM_DISCARD = 1500;

// the second system: the Rossler flow with c turned, x taken where the path crosses the plane y = 0 going up
const ROSS_A = 0.2;
const ROSS_B = 0.2;
const C_LO = 2.4;
const C_HI = 4.6;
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
const BRANCH_COUNTS = [1, 2, 4, 8];

// the data of the page, each worked out when its step is prepared
const main = lazyOf(() => dotsOf(bifurcation(logistic, R_LO, R_HI, COLS, KEEP, DISCARD, SEED), 0, 1));
const zoomed = lazyOf(() => dotsOf(bifurcation(logistic, ZOOM_R[0], ZOOM_R[1], ZOOM_COLS, ZOOM_KEEP, ZOOM_DISCARD, SEED), ZOOM_V[0], ZOOM_V[1]));
const rossData = lazyOf(() => {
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
const rossDots = lazyOf(() => rossData().dots);
/** the c at which the Rossler diagram has 2, 4 and 8 values */
export const rossSplits = () => rossData().splits;

/** where the pieces of a picture stand on a stage: the wide one, and the narrow one for a phone */
type Geo = {
  // the map of the rule, the small chart of years above it, the map of the second system, which takes the chart's place, and the zoomed piece
  map: Box;
  chart: Box;
  chartWindow: number;
  ross: Box;
  zoomBox: Box;
  approachX: number;
  // the four small charts of the first step
  quadX: number;
  quadPitch: number;
  quadW: number;
  quadY0: number;
  quadY1: number;
  // distances of numbers and names from their axes, in stage units
  drop: number;
  side: number;
  name: number;
  beside: number;
  row: number;
  low: number;
  rise: number;
  fan: number;
  settingX: number;
  // the gaps: the brackets stand high over the map, each length under its bracket, and the ends of a bracket are this tall
  brkY: number;
  lenGap: number;
  capHalf: number;
  // the row of numbers under the second map, as its distance from the map
  rossRow: number;
  // the bars of the step about the factor
  barX0: number;
  barPer: number;
  barH: number;
  bigBase: number;
  smallBase: number;
  barNoGap: number;
  ratioY: number;
  ratioX: number;
  limitY: number;
  limitX: number;
  limitLabelX: number;
  // the second system's names, and the rows of the step that puts the factor between the maps
  settingC: number;
  noC: number;
  rossNameX: number;
  rossNameDrop: number;
  realUpY: number;
  realMidY: number;
  realDownY: number;
  numberHalf: number;
  bigSize: number;
  // whether the counts 1, 2, 4, 8 stand under the branches of the second map: the row is too full on a phone
  branches: boolean;
  // the answer line of the last step: one line, or two on a phone
  answerX: number;
  answerY: number;
  answerBY: number;
  twoLines: boolean;
};

const WIDE: Geo = {
  map: { x0: 16, y0: 6, x1: 126, y1: 26 },
  chart: { x0: 16, y0: 50, x1: 60, y1: 64 },
  chartWindow: 84,
  ross: { x0: 16, y0: 49, x1: 126, y1: 69 },
  zoomBox: { x0: 16, y0: 43.5, x1: 126, y1: 69 },
  approachX: 1,
  quadX: 16,
  quadPitch: 28.5,
  quadW: 23.5,
  quadY0: 50,
  quadY1: 62,
  drop: 3.4,
  side: 3.4,
  name: 1.5,
  beside: 3,
  row: 3.2,
  low: 3,
  rise: 3.6,
  fan: 0,
  settingX: 106,
  brkY: 54,
  lenGap: 3.4,
  capHalf: 1,
  rossRow: 6.5,
  barX0: 36,
  barPer: 80,
  barH: 3,
  bigBase: 40,
  smallBase: 34,
  barNoGap: 1.5,
  ratioY: 46.5,
  ratioX: 126,
  limitY: 53,
  limitX: 126,
  limitLabelX: 115.5,
  settingC: 96,
  noC: 126,
  rossNameX: 56,
  rossNameDrop: 0,
  realUpY: 33.4,
  realMidY: 39.7,
  realDownY: 45.4,
  numberHalf: 2.2,
  bigSize: 4.6,
  branches: true,
  answerX: 71,
  answerY: 34,
  answerBY: 0,
  twoLines: false,
};

const NARROW: Geo = {
  map: { x0: 22, y0: 9, x1: 96, y1: 29 },
  chart: { x0: 22, y0: 62, x1: 64, y1: 78 },
  chartWindow: 70,
  ross: { x0: 22, y0: 62, x1: 96, y1: 82 },
  zoomBox: { x0: 22, y0: 48, x1: 96, y1: 81.5 },
  approachX: 1,
  quadX: 12,
  quadPitch: 22,
  quadW: 19,
  quadY0: 62,
  quadY1: 78,
  drop: 4.6,
  side: 4.2,
  name: 1.8,
  beside: 3.5,
  row: 4.2,
  low: 4,
  rise: 6.2,
  fan: 1.5,
  settingX: 62,
  brkY: 79,
  lenGap: 5.2,
  capHalf: 1.4,
  rossRow: 11,
  barX0: 36,
  barPer: 120,
  barH: 4,
  bigBase: 45.5,
  smallBase: 37.5,
  barNoGap: 1.5,
  ratioY: 54.5,
  ratioX: 96,
  limitY: 64.5,
  limitX: 96,
  limitLabelX: 79.5,
  settingC: 59,
  noC: 96,
  rossNameX: 59,
  rossNameDrop: 10,
  realUpY: 38.5,
  realMidY: 46.9,
  realDownY: 57,
  numberHalf: 3,
  bigSize: 7,
  branches: false,
  answerX: 59,
  answerY: 33,
  answerBY: 43.5,
  twoLines: true,
};

// the bars of the ratio step, how the narrow canvas and the wide one share their measures
const AXIS_W = 1;
const LINE_W = 1;
const BRACKET_W = 2;
const STRONG_W = 2;
const DOT_PX = 4;
// the size of the text of a number, in stage units, as the engine draws its own numbers
const TEXT_UNITS = 2.2;
const SHADE_ALPHA = 0.25;
const FEIGENBAUM = 4.669;
// the two brackets of the gaps stop this far short of the split they share, so each keeps its own end
const INSET = 0.5;
// the line from the big number stops this far from its text
const NUMBER_GAP = 0.4;
const SMALLS = Math.ceil(GAP_ONE / GAP_TWO);
const smallW = (g: Geo) => GAP_TWO * g.barPer;
const copyW = (g: Geo, k: number) => Math.min(smallW(g), GAP_ONE * g.barPer - k * smallW(g));

// the timing of a step in seconds from its entry; the column step is settled before the sheet is taken, 6.5 seconds in
const SERIES_AT = 0.6;
const SERIES_OVER = 2;
const LEVEL_AT = 3;
const LINE_OVER = 0.8;
const DOT_AT = 3.4;
const FLY_AT = 3.8;
const FLY_OVER = 0.9;
const DIAG_AT = 4.8;
const FADE = 0.4;
const NAME_AT = 1;
const COPY_AT = 0.6;
const COPY_GAP = 0.4;
const BRACKET_AT = 0.5;
const BRACKET_OVER = 0.8;
const BRACKET_GAP = 1.5;
// a step that brings in something new first lets what it replaces fade out, which takes just under half a second
const LATE_AT = 0.45;
const AFTER_AT = 0.6;

const plain = (v: number) => String(Number(v.toFixed(DIGITS)));
const settingText = (v: number) => `r = ${v.toFixed(2)}`;
const shortText = (v: number) => `r ${plain(v)}`;
const gapText = (v: number) => v.toFixed(DIGITS);

const items = {
  zoom: diagramOf(zoomed, () => ONE, () => MUTED),
  diag: diagramOf(main, () => ONE, () => MUTED),
  ross: diagramOf(rossDots, () => TWO, () => MUTED),

  dAxX: segmentOf(() => MUTED, AXIS_W),
  dAxY: segmentOf(() => MUTED, AXIS_W),
  lblDR: labelOf(() => MUTED, "center"),
  lblDV: labelOf(() => MUTED, "right"),
  nR0: numberOf(() => MUTED, "left", plain),
  nR1: numberOf(() => MUTED, "center", plain),
  nR2: numberOf(() => MUTED, "right", plain),
  nV0: numberOf(() => MUTED, "right", plain),
  nV1: numberOf(() => MUTED, "right", plain),

  q0: runItem(() => ONE, START, YEARS),
  q1: runItem(() => ONE, START, YEARS),
  q2: runItem(() => ONE, START, YEARS),
  q3: runItem(() => ONE, START, YEARS),
  qn0: numberOf(() => INK, "center", shortText),
  qn1: numberOf(() => INK, "center", shortText),
  qn2: numberOf(() => INK, "center", shortText),
  qn3: numberOf(() => INK, "center", shortText),
  cn0: segmentOf(() => MUTED, LINE_W),
  cn1: segmentOf(() => MUTED, LINE_W),
  cn2: segmentOf(() => MUTED, LINE_W),
  cn3: segmentOf(() => MUTED, LINE_W),

  scAxX: segmentOf(() => MUTED, AXIS_W),
  scAxY: segmentOf(() => MUTED, AXIS_W),
  lblSX: labelOf(() => MUTED, "left"),
  lblSY: labelOf(() => MUTED, "right"),
  nS0: numberOf(() => MUTED, "right", plain),
  nS1: numberOf(() => MUTED, "right", plain),
  shade: barOf(() => MUTED),
  lblApproach: labelOf(() => MUTED, "left"),
  series: runItem(() => ONE, START, YEARS),
  cycle: runItem(() => ONE, WINDOW_START, YEARS),
  rNo: numberOf(() => INK, "left", settingText),
  lvl: segmentOf(() => MUTED, 1),
  lvlNo: numberOf(() => INK, "left", plain),
  colDot: dotOf(() => TWO),
  dotNo: bigNumberOf(() => INK, plain, "left"),
  dotLo: dotOf(() => TWO),
  dotHi: dotOf(() => TWO),
  tie1: segmentOf(() => MUTED, 1),
  tie2: segmentOf(() => MUTED, 1),

  lnA: segmentOf(() => MUTED, LINE_W),
  lnB: segmentOf(() => MUTED, LINE_W),
  lnC: segmentOf(() => MUTED, LINE_W),
  lnD: segmentOf(() => MUTED, LINE_W),
  lnE: segmentOf(() => MUTED, LINE_W),
  nLnA: numberOf(() => INK, "center", plain),
  nLnB: numberOf(() => INK, "right", plain),
  nLnC: numberOf(() => INK, "left", plain),
  nLnD: numberOf(() => INK, "center", plain),
  nLnE: numberOf(() => INK, "center", plain),
  lblFour: labelOf(() => INK, "right"),
  lblEight: labelOf(() => INK, "left"),
  lblThree: labelOf(() => INK, "right"),
  winFrame: frameOf(() => TWO, 1),

  brk1: segmentOf(() => TWO, BRACKET_W),
  brk2: segmentOf(() => ONE, BRACKET_W),
  e1a: segmentOf(() => TWO, BRACKET_W),
  e1b: segmentOf(() => TWO, BRACKET_W),
  e2a: segmentOf(() => ONE, BRACKET_W),
  e2b: segmentOf(() => ONE, BRACKET_W),
  bigBar: barOf(() => TWO),
  s0: barOf(() => ONE),
  s1: barOf(() => ONE),
  s2: barOf(() => ONE),
  s3: barOf(() => ONE),
  s4: barOf(() => ONE),
  nBrk1: numberOf(() => INK, "center", gapText),
  nBrk2: numberOf(() => INK, "center", gapText),
  nBig: numberOf(() => INK, "right", gapText),
  nSmall: numberOf(() => INK, "right", gapText),
  nLimit: numberOf(() => INK, "right", plain),
  lblLimit: labelOf(() => MUTED, "right"),
  lblRatio: labelOf(() => INK, "right"),

  rAxX: segmentOf(() => MUTED, AXIS_W),
  rAxY: segmentOf(() => MUTED, AXIS_W),
  lblDC: labelOf(() => MUTED, "center"),
  nC0: numberOf(() => MUTED, "left", plain),
  nC1: numberOf(() => MUTED, "right", plain),
  nCs0: numberOf(() => INK, "left", plain),
  nCs1: numberOf(() => INK, "right", plain),
  nCs2: numberOf(() => INK, "left", plain),
  nBr0: numberOf(() => INK, "center", plain),
  nBr1: numberOf(() => INK, "center", plain),
  nBr2: numberOf(() => INK, "center", plain),
  nBr3: numberOf(() => INK, "center", plain),
  lblRoss: labelOf(() => INK, "center"),
  conn0: segmentOf(() => MUTED, 1),
  conn1: segmentOf(() => MUTED, 1),
  conn2: segmentOf(() => MUTED, 1),
  rl0: segmentOf(() => MUTED, LINE_W),
  rl1: segmentOf(() => MUTED, LINE_W),
  rl2: segmentOf(() => MUTED, LINE_W),
  rb1: segmentOf(() => TWO, BRACKET_W),
  rb2: segmentOf(() => ONE, BRACKET_W),
  nReal: bigNumberOf(() => INK, plain),
  lk1: segmentOf(() => INK, STRONG_W),
  lk2: segmentOf(() => INK, STRONG_W),
  lk3: segmentOf(() => INK, STRONG_W),
  lk4: segmentOf(() => INK, STRONG_W),

  zoomFrame: frameOf(() => TWO, 1),
  zt1: segmentOf(() => MUTED, LINE_W),
  zt2: segmentOf(() => MUTED, LINE_W),
  lblAnswer: labelOf(() => INK, "center"),
  lblAnswerB: labelOf(() => INK, "center"),
};
type Is = typeof items;

const SMALL_IDS = ["s0", "s1", "s2", "s3", "s4"] as const;
type SmallId = (typeof SMALL_IDS)[number];

const middle = (a: number, b: number) => (a + b) / 2;
const xr = (b: Box, r: number) => b.x0 + ((r - R_AXIS) / (R_HI - R_AXIS)) * (b.x1 - b.x0);
const yv = (b: Box, v: number) => b.y0 + v * (b.y1 - b.y0);
const kx = (b: Box, k: number) => b.x0 + (k / YEARS) * (b.x1 - b.x0);
const ky = (b: Box, v: number) => b.y0 + v * (b.y1 - b.y0);

const boxPose = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
const axisX = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y0 });
const axisY = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x0, y1: b.y1 });
/** the box the dots of a map fill: from its first column, which stands a little in from the axis */
const dbox = (b: Box): Box => ({ x0: xr(b, R_LO), y0: b.y0, x1: b.x1, y1: b.y1 });
const diagAt = (b: Box, reach: number) => ({ ...boxPose(dbox(b)), reach });
const stripeBox = (b: Box): Box => ({ x0: xr(b, ZOOM_R[0]), y0: yv(b, ZOOM_V[0]), x1: xr(b, ZOOM_R[1]), y1: yv(b, ZOOM_V[1]) });

/** the axes of a map of the rule: the two lines and their names, and the numbers of the share */
const frameAxes = (g: Geo, b: Box, settingX: number): Pose<Is> => ({
  dAxX: axisX(b),
  dAxY: axisY(b),
  lblDR: { x: settingX, y: b.y0 - g.drop, text: L("Setting r") },
  lblDV: { x: b.x0 - g.name, y: middle(b.y0, b.y1), text: L("Share") },
  nV0: { x: b.x0 - g.side, y: b.y0, value: 0 },
  nV1: { x: b.x0 - g.side, y: b.y1, value: 1 },
});
/** the numbers at the ends of r below the map */
const endNumbers = (g: Geo, b: Box): Pose<Is> => ({
  nR0: { x: xr(b, R_LO), y: b.y0 - g.drop, value: R_LO },
  nR2: { x: xr(b, R_HI), y: b.y0 - g.drop, value: R_HI },
});
const topAxes = (g: Geo, b: Box): Pose<Is> => ({ ...frameAxes(g, b, g.settingX), ...endNumbers(g, b) });
const tickThree = (g: Geo, b: Box): Pose<Is> => ({ nR1: { x: xr(b, R_THREE), y: b.y0 - g.drop, value: R_THREE } });

/** the axes of the small chart of years, up to the right end of the chart */
const chartAxes = (g: Geo, c: Box): Pose<Is> => ({
  scAxX: axisX(c),
  scAxY: axisY(c),
  lblSX: { x: c.x0, y: c.y0 - g.drop, text: L("Year") },
  lblSY: { x: c.x0 - g.name, y: middle(c.y0, c.y1), text: L("Share") },
  nS0: { x: c.x0 - g.side, y: c.y0, value: 0 },
  nS1: { x: c.x0 - g.side, y: c.y1, value: 1 },
});
/** the run of the rule in the small chart at a setting, with its number beside the chart */
const runAt = (g: Geo, r: number, years = YEARS): Pose<Is> => ({
  series: { ...boxPose(g.chart), r, n: years },
  rNo: { x: g.chart.x1 + g.beside, y: g.chart.y0 + g.low, value: r },
});
/** the vertical line at a setting through the map and its number over the map */
const splitAt = (g: Geo, b: Box, id: "A" | "B" | "C" | "D" | "E", r: number): Pose<Is> => ({
  [`ln${id}`]: { x0: xr(b, r), y0: b.y0, x1: xr(b, r), y1: b.y1 },
  [`nLn${id}`]: { x: xr(b, r), y: b.y1 + g.row, value: r },
});

const levelsAt = (r: number) => {
  const run = runOf(r, START, YEARS);
  return [run[YEARS - 1], run[YEARS]].sort((a, b) => a - b);
};

const quadBox = (g: Geo, k: number): Box => ({ x0: g.quadX + k * g.quadPitch, y0: g.quadY0, x1: g.quadX + k * g.quadPitch + g.quadW, y1: g.quadY1 });
/** the four small charts of the last page in a row, each tied by a line to its setting on the axis of the map */
const quadPose = (g: Geo): Pose<Is> => {
  const out: Record<string, Record<string, number>> = {};
  QUAD_RS.forEach((r, k) => {
    const b = quadBox(g, k);
    out[`q${k}`] = { ...boxPose(b), r, n: YEARS };
    out[`qn${k}`] = { x: middle(b.x0, b.x1), y: b.y1 + g.drop, value: r };
    out[`cn${k}`] = { x0: middle(b.x0, b.x1), y0: b.y0, x1: xr(g.map, r), y1: g.map.y0 };
  });
  return out as Pose<Is>;
};

const windowChart = (g: Geo): Box => ({ ...g.chart, x1: g.chartWindow });
const windowFrame = (g: Geo): Box => ({ x0: xr(g.map, WINDOW_FROM), y0: g.map.y0, x1: xr(g.map, WINDOW_TO), y1: g.map.y1 });

const bracket = (b: Box, y: number, a: number, c: number) => ({ x0: xr(b, a), y0: y, x1: xr(b, c), y1: y });
/** the three splits as lines through the map, with the two gaps between them as brackets with ends high over its numbers, each length under its bracket */
const gapPose = (g: Geo, b: Box): Pose<Is> => {
  const y = g.brkY;
  const lenY = g.brkY - g.lenGap;
  const xa = xr(b, R_THREE);
  const xb = xr(b, SPLITS[1]);
  const xc = xr(b, SPLITS[2]);
  const capAt = (x: number) => ({ x0: x, y0: y - g.capHalf, x1: x, y1: y + g.capHalf });
  return {
    ...splitAt(g, b, "A", R_THREE),
    ...splitAt(g, b, "B", SPLITS[1]),
    ...splitAt(g, b, "C", SPLITS[2]),
    brk1: { x0: xa, y0: y, x1: xb - INSET, y1: y },
    brk2: { x0: xb + INSET, y0: y, x1: xc, y1: y },
    e1a: capAt(xa),
    e1b: capAt(xb - INSET),
    e2a: capAt(xb + INSET),
    e2b: capAt(xc),
    nBrk1: { x: middle(xa, xb), y: lenY, value: GAP_ONE },
    nBrk2: { x: middle(xb, xc), y: lenY, value: GAP_TWO },
  };
};

const copyPose = (g: Geo, k: number) => ({ x: g.barX0 + k * smallW(g) + copyW(g, k) / 2, base: g.smallBase, height: g.barH, width: copyW(g, k), alpha: 0 });
const copies = (g: Geo) => Object.fromEntries(SMALL_IDS.slice(0, SMALLS).map((id, k) => [id, copyPose(g, k)])) as Partial<Record<SmallId, ReturnType<typeof copyPose>>>;
const copyCues = (): Cue<Is>[] => SMALL_IDS.slice(0, SMALLS).map((id, k) => ({ at: COPY_AT + k * COPY_GAP, item: id, prop: "alpha", to: 1, over: FADE }));

const limitPose = (g: Geo, y: number): Pose<Is> => ({
  nLimit: { x: g.limitX, y, value: FEIGENBAUM },
  lblLimit: { x: g.limitLabelX, y, text: L("Limit") },
});
const ratioPose = (g: Geo): Pose<Is> => ({
  ...gapPose(g, g.map),
  ...limitPose(g, g.limitY),
  bigBar: { x: g.barX0 + (GAP_ONE * g.barPer) / 2, base: g.bigBase, height: g.barH, width: GAP_ONE * g.barPer },
  nBig: { x: g.barX0 - g.barNoGap, y: g.bigBase + g.barH / 2, value: GAP_ONE },
  nSmall: { x: g.barX0 - g.barNoGap, y: g.smallBase + g.barH / 2, value: GAP_TWO },
  lblRatio: { x: g.ratioX, y: g.ratioY, text: `${gapText(GAP_ONE)} ÷ ${gapText(GAP_TWO)} ≈ ${(GAP_ONE / GAP_TWO).toFixed(1)}` },
  ...copies(g),
});

/** the brackets of the gaps come in one after another, left to right, each with its ends and its length */
const gapPoseTimed = (g: Geo): Pose<Is> => {
  const full = gapPose(g, g.map);
  return {
    ...full,
    brk1: { ...full.brk1, draw: 0 },
    brk2: { ...full.brk2, draw: 0 },
    e1a: { ...full.e1a, alpha: 0 },
    e1b: { ...full.e1b, alpha: 0 },
    e2a: { ...full.e2a, alpha: 0 },
    e2b: { ...full.e2b, alpha: 0 },
    nBrk1: { ...full.nBrk1, alpha: 0 },
    nBrk2: { ...full.nBrk2, alpha: 0 },
  };
};
const gapCues = (): Cue<Is>[] => [
  { at: BRACKET_AT, item: "e1a", prop: "alpha", to: 1, over: FADE },
  { at: BRACKET_AT, item: "brk1", prop: "draw", to: 1, over: BRACKET_OVER },
  { at: BRACKET_AT + BRACKET_OVER, item: "e1b", prop: "alpha", to: 1, over: FADE },
  { at: BRACKET_AT + BRACKET_OVER, item: "nBrk1", prop: "alpha", to: 1, over: FADE },
  { at: BRACKET_AT + BRACKET_GAP, item: "e2a", prop: "alpha", to: 1, over: FADE },
  { at: BRACKET_AT + BRACKET_GAP, item: "brk2", prop: "draw", to: 1, over: BRACKET_OVER },
  { at: BRACKET_AT + BRACKET_GAP + BRACKET_OVER, item: "e2b", prop: "alpha", to: 1, over: FADE },
  { at: BRACKET_AT + BRACKET_GAP + BRACKET_OVER, item: "nBrk2", prop: "alpha", to: 1, over: FADE },
];

/** where a point of the drawn map of the rule stands, read from the drawn map */
const diagX = (read: Read<Is>, r: number) => read.value("diag", "x0") + ((r - R_LO) / (R_HI - R_LO)) * (read.value("diag", "x1") - read.value("diag", "x0"));
const diagY = (read: Read<Is>, v: number) => read.value("diag", "y0") + v * (read.value("diag", "y1") - read.value("diag", "y0"));

/** the x of a c on the second map, read from the drawn map */
const rossX = (read: Read<Is>, c: number) => read.value("ross", "x0") + ((c - C_LO) / (C_HI - C_LO)) * (read.value("ross", "x1") - read.value("ross", "x0"));
/** the x of a split of the second system on its map, and only once the map is shown, so the data are not worked out before they are needed */
const splitX = (read: Read<Is>, k: number) => (read.alpha("ross") < HIDDEN ? read.value("ross", "x0") : rossX(read, rossSplits()[k]));
/** the edges of the stretches of the second map between its splits: its left side, the three splits, its right side */
const edgeX = (read: Read<Is>, k: number) => (k === 0 ? read.value("ross", "x0") : k > rossSplits().length ? read.value("ross", "x1") : splitX(read, k - 1));
const loose = (item: string, prop: string, of: (read: Read<Is>) => number): Link<Is> => ({ item, prop, of }) as Link<Is>;
const SPLIT_LINKS: Link<Is>[] = [
  loose("rl0", "x0", (read) => splitX(read, 0)),
  loose("rl0", "x1", (read) => splitX(read, 0)),
  loose("rl1", "x0", (read) => splitX(read, 1)),
  loose("rl1", "x1", (read) => splitX(read, 1)),
  loose("rl2", "x0", (read) => splitX(read, 2)),
  loose("rl2", "x1", (read) => splitX(read, 2)),
  loose("conn0", "x1", (read) => splitX(read, 0)),
  loose("conn1", "x1", (read) => splitX(read, 1)),
  loose("conn2", "x1", (read) => splitX(read, 2)),
  loose("rb1", "x0", (read) => splitX(read, 0)),
  loose("rb1", "x1", (read) => splitX(read, 1)),
  loose("rb2", "x0", (read) => splitX(read, 1)),
  loose("rb2", "x1", (read) => splitX(read, 2)),
  loose("lk3", "x1", (read) => middle(splitX(read, 0), splitX(read, 1))),
  loose("lk4", "x1", (read) => middle(splitX(read, 1), splitX(read, 2))),
  loose("nCs0", "x", (read) => splitX(read, 0)),
  loose("nCs1", "x", (read) => splitX(read, 1)),
  loose("nCs2", "x", (read) => splitX(read, 2)),
  loose("nCs0", "value", (read) => (read.alpha("ross") < HIDDEN ? C_LO : rossSplits()[0])),
  loose("nCs1", "value", (read) => (read.alpha("ross") < HIDDEN ? C_LO : rossSplits()[1])),
  loose("nCs2", "value", (read) => (read.alpha("ross") < HIDDEN ? C_LO : rossSplits()[2])),
  ...BRANCH_COUNTS.map((_, k) => loose(`nBr${k}`, "x", (read) => (read.alpha("ross") < HIDDEN ? read.value("ross", "x0") : middle(edgeX(read, k), edgeX(read, k + 1))))),
];

/** the second system's map where the small chart stood, with its names beside it; its y axis is named by the label the chart's y axis had */
const rossPose = (g: Geo): Pose<Is> => {
  const under = g.ross.y1 + g.drop;
  return {
    ross: { ...boxPose(g.ross), reach: ALL_COLS },
    rAxX: { x0: g.ross.x0, y0: g.ross.y1, x1: g.ross.x1, y1: g.ross.y1 },
    rAxY: axisY(g.ross),
    lblDC: { x: g.settingC, y: under, text: L("Setting c") },
    nC0: { x: g.ross.x0, y: under, value: C_LO },
    nC1: { x: g.noC, y: under, value: C_HI },
    lblRoss: { x: g.rossNameX, y: under + g.rossNameDrop, text: L("Rossler system") },
    lblSY: { x: g.ross.x0 - g.name, y: middle(g.ross.y0, g.ross.y1), text: L("Value x") },
    rl0: { y0: g.ross.y0, y1: g.ross.y1 },
    rl1: { y0: g.ross.y0, y1: g.ross.y1 },
    rl2: { y0: g.ross.y0, y1: g.ross.y1 },
  };
};
/** the row of numbers under the second map: the c of each split, with a line up to the split, and where the room allows the count of values of each branch between them */
const rossNumbers = (g: Geo): Pose<Is> => {
  const y = g.ross.y0 - g.rossRow;
  const out: Record<string, Record<string, number>> = {};
  [0, 1, 2].forEach((k) => {
    out[`nCs${k}`] = { x: g.ross.x0, y, value: C_LO };
    out[`rl${k}`] = { y0: y + g.numberHalf, y1: g.ross.y1 };
  });
  BRANCH_COUNTS.forEach((count, k) => {
    out[`nBr${k}`] = { x: g.ross.x0, y, value: count, alpha: g.branches ? 1 : 0 };
  });
  return out as Pose<Is>;
};
/** the lines of the three splits through the map of the rule, with their numbers over it */
const mapSplits = (g: Geo): Pose<Is> => ({ ...splitAt(g, g.map, "A", R_THREE), ...splitAt(g, g.map, "B", SPLITS[1]), ...splitAt(g, g.map, "C", SPLITS[2]) });
const mapOnly = (g: Geo): Pose<Is> => ({ diag: diagAt(g.map, ALL_COLS), ...topAxes(g, g.map), ...mapSplits(g) });

const CONN_IDS = ["conn0", "conn1", "conn2"] as const;
/** the lines from the splits of the map of the rule to the splits of the second map, from over the numbers of the first to under the numbers of the second */
const connectors = (g: Geo): Pose<Is> =>
  Object.fromEntries(CONN_IDS.map((id, k) => [id, { x0: xr(g.map, SPLITS[k]), y0: g.map.y1 + g.row + g.numberHalf, y1: g.ross.y0 - g.rossRow - g.numberHalf, alpha: 0 }])) as Pose<Is>;
/** the step of the second system: the map of the rule stays, the second map stands where the chart stood, the splits are tied */
const poseOther = (g: Geo): Pose<Is> => ({ ...mapOnly(g), ...connectors(g) });
const otherAct = (g: Geo, v: number): Pose<Is> => (v > 0 ? { ...rossPose(g), ...rossNumbers(g) } : {});
const otherCues = (): Cue<Is>[] => CONN_IDS.map((item) => ({ at: AFTER_AT, item, prop: "alpha", to: (values: Record<string, number>) => (values.other > 0 ? 1 : 0), over: FADE }) as Cue<Is>);

/** the two maps stay; the factor stands large between them with a strong line to each of the four gaps */
const poseReal = (g: Geo): Pose<Is> => {
  const mid = middle(g.map.x0, g.map.x1);
  const upOne = middle(xr(g.map, R_THREE), xr(g.map, SPLITS[1]));
  const upTwo = middle(xr(g.map, SPLITS[1]), xr(g.map, SPLITS[2]));
  const bigHalf = g.bigSize / 2 + NUMBER_GAP;
  return hidden(
    {
      ...mapOnly(g),
      ...rossPose(g),
      brk1: bracket(g.map, g.realUpY, R_THREE, SPLITS[1]),
      brk2: bracket(g.map, g.realUpY, SPLITS[1], SPLITS[2]),
      rb1: { y0: g.realDownY, y1: g.realDownY },
      rb2: { y0: g.realDownY, y1: g.realDownY },
      nReal: { x: mid, y: g.realMidY, value: FEIGENBAUM, size: g.bigSize },
      lk1: { x0: mid, y0: g.realMidY - bigHalf, x1: upOne, y1: g.realUpY },
      lk2: { x0: mid, y0: g.realMidY - bigHalf, x1: upTwo, y1: g.realUpY },
      lk3: { x0: mid, y0: g.realMidY + bigHalf, y1: g.realDownY },
      lk4: { x0: mid, y0: g.realMidY + bigHalf, y1: g.realDownY },
    },
    REAL_NEW,
  );
};
const REAL_NEW = ["brk1", "brk2", "rb1", "rb2", "nReal", "lk1", "lk2", "lk3", "lk4"];
const realCues = (): Cue<Is>[] => fadeIn(REAL_NEW, LATE_AT);

/**
 * the zoom: the map of the rule stays, with the frame on one branch, and the piece stands above it, as tall as the
 * room allows, with the share axis and the r axis of its own. the piece is empty until the button is pressed
 */
const zoomBase = (g: Geo): Pose<Is> => {
  const z = g.zoomBox;
  const under = z.y1 + g.drop;
  return {
    diag: diagAt(g.map, ALL_COLS),
    ...topAxes(g, g.map),
    zoomFrame: boxPose(stripeBox(g.map)),
    zoom: { ...boxPose(z), reach: NONE, alpha: 1 },
    rAxX: { x0: z.x0, y0: z.y1, x1: z.x1, y1: z.y1 },
    rAxY: axisY(z),
    lblSY: { x: z.x0 - g.name, y: middle(z.y0, z.y1), text: L("Share") },
    nS0: { x: z.x0 - g.side, y: z.y0, value: ZOOM_V[0] },
    nS1: { x: z.x0 - g.side, y: z.y1, value: ZOOM_V[1] },
    lblDC: { x: g.settingC, y: under, text: L("Setting r") },
    nC0: { x: z.x0, y: under, value: ZOOM_R[0] },
    nC1: { x: g.noC, y: under, value: ZOOM_R[1] },
    lblRoss: { x: g.rossNameX, y: under + g.rossNameDrop, text: L("Zoomed piece") },
  };
};
/** the frame on the map is tied to the piece by a line from each of its top corners to the matching bottom corner of the piece */
const TIE_IDS = ["zt1", "zt2"];
const poseZoom = (g: Geo): Pose<Is> =>
  hidden(
    {
      ...zoomBase(g),
      zt1: { x0: g.map.x0, y0: g.map.y1, x1: g.zoomBox.x0, y1: g.zoomBox.y0 },
      zt2: { x0: g.map.x1, y0: g.map.y1, x1: g.zoomBox.x1, y1: g.zoomBox.y0 },
    },
    TIE_IDS,
  );
const zoomCues = (): Cue<Is>[] => fadeIn(TIE_IDS, LATE_AT);
/** the button: the piece fills with the dots of the branch */
const zoomAct = (_g: Geo, v: number): Pose<Is> => (v > 0 ? { zoom: { reach: ZOOM_COLS - 1 } } : {});
/** the answer to the question of the page: one line, or two on a phone */
const answerPose = (g: Geo): Pose<Is> =>
  g.twoLines
    ? {
        lblAnswer: { x: g.answerX, y: g.answerY, text: L("Splits at r = 3, 3.449, 3.544") },
        lblAnswerB: { x: g.answerX, y: g.answerBY, text: L("Then chaos") },
      }
    : { lblAnswer: { x: g.answerX, y: g.answerY, text: L("Splits at r = 3, 3.449 and 3.544, then chaos") } };
const ANSWER_IDS = ["lblAnswer", "lblAnswerB"];
const poseZoomNext = (g: Geo): Pose<Is> => {
  const zoom = zoomBase(g);
  return hidden({ ...zoom, zoom: { ...zoom.zoom, reach: ZOOM_COLS - 1 }, ...answerPose(g) }, ANSWER_IDS.filter((id) => id in answerPose(g)));
};
const nextCues = (g: Geo): Cue<Is>[] => fadeIn(ANSWER_IDS.filter((id) => id in answerPose(g)), LATE_AT);

type Loose = Record<string, Record<string, number | string> | undefined>;
/** the pose with these items at opacity 0, for a cue to bring them in */
const hidden = (pose: Pose<Is>, ids: string[]): Pose<Is> => {
  const out: Loose = { ...(pose as Loose) };
  ids.forEach((id) => {
    out[id] = { ...out[id], alpha: 0 };
  });
  return out as Pose<Is>;
};
const fadeIn = (ids: string[], at: number): Cue<Is>[] => ids.map((item) => ({ at, item, prop: "alpha", to: 1, over: FADE }) as Cue<Is>);

const columnCues = (g: Geo): Cue<Is>[] => [
  ...fadeIn(COLUMN_LATE, LATE_AT),
  { at: SERIES_AT, item: "series", prop: "n", to: YEARS, over: SERIES_OVER },
  { at: LEVEL_AT, item: "lvl", prop: "draw", to: 1, over: LINE_OVER },
  { at: LEVEL_AT, item: "lvlNo", prop: "alpha", to: 1, over: FADE },
  { at: DOT_AT, item: "colDot", prop: "alpha", to: 1, over: FADE },
  { at: FLY_AT, item: "colDot", prop: "y", to: yv(g.map, LEVEL), over: FLY_OVER },
  { at: FLY_AT + FLY_OVER, item: "colDot", prop: "x", to: xr(g.map, R_LO), over: FLY_OVER },
  { at: FLY_AT + FLY_OVER + FLY_OVER, item: "dotNo", prop: "alpha", to: 1, over: FADE },
  { at: DIAG_AT + FLY_OVER, item: "diag", prop: "reach", to: 0, over: FADE },
];

const QUAD_IDS = ["q0", "q1", "q2", "q3", "qn0", "qn1", "qn2", "qn3", "cn0", "cn1", "cn2", "cn3"];
const poseMap = (g: Geo): Pose<Is> => hidden({ diag: diagAt(g.map, NONE), ...frameAxes(g, g.map, g.settingX), ...quadPose(g) }, QUAD_IDS);
const mapCues = (): Cue<Is>[] => fadeIn(QUAD_IDS, LATE_AT);
const COLUMN_LATE = ["lblSX", "lblSY", "lblApproach"];
const poseColumn = (g: Geo): Pose<Is> => hidden({
  diag: diagAt(g.map, NONE),
  ...topAxes(g, g.map),
  ...chartAxes(g, g.chart),
  shade: { x: kx(g.chart, APPROACH / 2), base: g.chart.y0, height: g.chart.y1 - g.chart.y0, width: kx(g.chart, APPROACH) - kx(g.chart, 0), alpha: SHADE_ALPHA },
  lblApproach: { x: g.chart.x0 + g.approachX, y: g.chart.y1 + g.drop, text: L("Approach") },
  series: { ...boxPose(g.chart), r: R_LO, n: 0 },
  lvl: { x0: g.chart.x0, y0: ky(g.chart, LEVEL), x1: g.chart.x1, y1: ky(g.chart, LEVEL), draw: 0 },
  lvlNo: { x: g.chart.x1 + g.beside, y: ky(g.chart, LEVEL), value: LEVEL, alpha: 0 },
  colDot: { x: g.chart.x1, y: ky(g.chart, LEVEL), size: DOT_PX, alpha: 0 },
  dotNo: { x: xr(g.map, R_LO) + g.beside, y: yv(g.map, LEVEL), value: LEVEL, size: TEXT_UNITS, alpha: 0 },
}, COLUMN_LATE);
const poseSweep = (g: Geo): Pose<Is> => ({ diag: { ...diagAt(g.map, 0), lines: 1 }, ...topAxes(g, g.map), ...tickThree(g, g.map), ...chartAxes(g, g.chart), ...runAt(g, R_LO) });
const poseSplit = (g: Geo): Pose<Is> => ({
  diag: diagAt(g.map, colOf(R_THREE)),
  ...topAxes(g, g.map),
  ...tickThree(g, g.map),
  ...chartAxes(g, g.chart),
  ...runAt(g, R_THREE),
  ...splitAt(g, g.map, "A", R_THREE),
});
const poseAgain = (g: Geo): Pose<Is> => ({
  diag: diagAt(g.map, colOf(R_SPLIT)),
  ...topAxes(g, g.map),
  ...tickThree(g, g.map),
  ...chartAxes(g, g.chart),
  ...runAt(g, R_SPLIT),
  ...splitAt(g, g.map, "A", R_THREE),
});
const poseFeigenbaum = (g: Geo): Pose<Is> => ({ diag: diagAt(g.map, colOf(R_EIGHT)), ...topAxes(g, g.map), ...tickThree(g, g.map), ...gapPoseTimed(g) });
const RATIO_LATE = ["bigBar", "nBig", "nSmall", "lblRatio", "nLimit", "lblLimit"];
const poseRatio = (g: Geo): Pose<Is> => hidden({ diag: diagAt(g.map, colOf(R_EIGHT)), ...topAxes(g, g.map), ...tickThree(g, g.map), ...ratioPose(g) }, RATIO_LATE);
const ratioCues = (): Cue<Is>[] => [...fadeIn(RATIO_LATE, LATE_AT), ...copyCues()];
const poseChaos = (g: Geo): Pose<Is> =>
  hidden(
    {
      diag: diagAt(g.map, colOf(R_EIGHT)),
      ...topAxes(g, g.map),
      ...tickThree(g, g.map),
      ...chartAxes(g, g.chart),
      ...runAt(g, R_FOUR),
    },
    ["series", "rNo"],
  );
const chaosCues = (): Cue<Is>[] => [
  { at: LATE_AT, item: "series", prop: "alpha", to: 1, over: FADE },
  { at: NAME_AT, item: "rNo", prop: "alpha", to: 1, over: FADE },
];
const poseWindow = (g: Geo): Pose<Is> => {
  const chart = windowChart(g);
  return {
    diag: diagAt(g.map, ALL_COLS),
    ...topAxes(g, g.map),
    ...tickThree(g, g.map),
    ...chartAxes(g, chart),
    cycle: { ...boxPose(chart), r: WINDOW_R, n: YEARS },
    lblThree: { x: chart.x1, y: chart.y0 - g.drop, text: L("3 values"), alpha: 0 },
    ...splitAt(g, g.map, "E", WINDOW_R),
    winFrame: boxPose(windowFrame(g)),
  };
};
const windowCues = (): Cue<Is>[] => fadeIn(["lblThree"], AFTER_AT);

const sweepAct = (g: Geo, v: number): Pose<Is> => (v > 0 ? { diag: diagAt(g.map, colOf(R_THREE)), ...runAt(g, R_THREE) } : {});
/** the button: the line splits, and the two levels of the small chart are tied to two dots of the column */
const splitAct = (g: Geo, v: number): Pose<Is> => {
  if (v <= 0) return {};
  const [low, high] = levelsAt(R_SPLIT);
  const x = xr(g.map, R_SPLIT);
  return {
    diag: diagAt(g.map, colOf(R_SPLIT)),
    ...runAt(g, R_SPLIT),
    tie1: { x0: g.chart.x1, y0: ky(g.chart, low), x1: x, y1: yv(g.map, low) },
    tie2: { x0: g.chart.x1, y0: ky(g.chart, high), x1: x, y1: yv(g.map, high) },
    dotLo: { x, y: yv(g.map, low), size: DOT_PX, trail: 0 },
    dotHi: { x, y: yv(g.map, high), size: DOT_PX, trail: 0 },
  };
};
const againAct = (g: Geo, v: number): Pose<Is> =>
  v > 0
    ? {
        diag: diagAt(g.map, colOf(R_EIGHT)),
        ...runAt(g, R_FOUR),
        ...splitAt(g, g.map, "B", SPLITS[1]),
        ...splitAt(g, g.map, "C", SPLITS[2]),
        lblFour: { x: xr(g.map, SPLITS[1]) - g.fan, y: g.map.y1 + g.row + g.rise, text: L("4 values") },
        lblEight: { x: xr(g.map, SPLITS[2]) + g.fan, y: g.map.y1 + g.row + g.rise, text: L("8 values") },
      }
    : {};
const chaosAct = (g: Geo, v: number): Pose<Is> => (v > 0 ? { diag: diagAt(g.map, ALL_COLS), ...runAt(g, R_CHAOS), ...splitAt(g, g.map, "D", ACCUMULATION) } : {});

/** a pose built on the wide stage and on the narrow one */
const both = (build: (g: Geo) => Pose<Is>) => ({ pose: build(WIDE), narrow: build(NARROW) });
const bothCues = (build: (g: Geo) => Cue<Is>[]) => ({ cues: build(WIDE), narrowCues: build(NARROW) });
const onBoth = (build: (g: Geo, v: number) => Pose<Is>) => ({ pose: (v: number) => build(WIDE, v), narrow: (v: number) => build(NARROW, v) });

export const scene = defineScene({
  items,
  narrow: NARROW_STAGE,
  wide: { w: 130, h: 75 },
  steps: [
    { id: "map", ...both(poseMap), ...bothCues(mapCues), needs: [] },
    { id: "column", ...both(poseColumn), ...bothCues(columnCues), needs: [main] },
    { id: "sweep", ...both(poseSweep), acts: ["sweep"], needs: [main] },
    { id: "split", ...both(poseSplit), acts: ["split"], needs: [main] },
    { id: "again", ...both(poseAgain), acts: ["again"], needs: [main] },
    { id: "feigenbaum", ...both(poseFeigenbaum), ...bothCues(gapCues), needs: [main] },
    { id: "ratio", ...both(poseRatio), ...bothCues(ratioCues), needs: [main] },
    { id: "chaos", ...both(poseChaos), ...bothCues(chaosCues), acts: ["chaos"], needs: [main] },
    { id: "window", ...both(poseWindow), ...bothCues(windowCues), needs: [main] },
    { id: "other", ...both(poseOther), ...bothCues(otherCues), acts: ["other"], needs: [main, rossData] },
    { id: "real", ...both(poseReal), ...bothCues(realCues), needs: [main, rossData] },
    { id: "zoom", ...both(poseZoom), ...bothCues(zoomCues), acts: ["zoom"], needs: [main, zoomed] },
    { id: "next", ...both(poseZoomNext), ...bothCues(nextCues), needs: [main, zoomed] },
  ],
  acts: {
    sweep: { start: 0, ...onBoth(sweepAct) },
    split: { start: 0, ...onBoth(splitAct) },
    again: { start: 0, ...onBoth(againAct) },
    chaos: { start: 0, ...onBoth(chaosAct) },
    other: { start: 1, ...onBoth(otherAct) },
    zoom: { start: 0, ...onBoth(zoomAct) },
  },
  links: [
    { item: "rNo", prop: "value", of: (read) => read.value("series", "r") },
    { item: "zoomFrame", prop: "x0", of: (read) => diagX(read, ZOOM_R[0]) },
    { item: "zoomFrame", prop: "x1", of: (read) => diagX(read, ZOOM_R[1]) },
    { item: "zoomFrame", prop: "y0", of: (read) => diagY(read, ZOOM_V[0]) },
    { item: "zoomFrame", prop: "y1", of: (read) => diagY(read, ZOOM_V[1]) },
    { item: "zt1", prop: "x0", of: (read) => diagX(read, ZOOM_R[0]) },
    { item: "zt1", prop: "y0", of: (read) => diagY(read, ZOOM_V[1]) },
    { item: "zt2", prop: "x0", of: (read) => diagX(read, ZOOM_R[1]) },
    { item: "zt2", prop: "y0", of: (read) => diagY(read, ZOOM_V[1]) },
    ...SPLIT_LINKS,
  ],
});
