import { INK, MUTED, ONE, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { diagramOf, dotsOf, runItem, runOf } from "@/scenes/chaos/diagram";
import { defineScene } from "@/scenes/stage/engine";
import { barOf, dotOf, frameOf, labelOf, numberOf, segmentOf } from "@/scenes/stage/items";
import type { Box } from "@/scenes/stage/place";
import type { Cue, Pose } from "@/scenes/stage/types";
import { crossing, rossler } from "@/systems/flow";
import { firstSplits, flowSplits, sweepOf } from "@/systems/doubling";
import { SEED, bifurcation, logistic, logisticSlope } from "@/systems/maps";

// the rule of the page: x becomes r x (1 - x). the diagram is r from R_LO to R_HI in COLS columns, each column the values the share keeps after DISCARD years
const R_LO = 2.8;
const R_HI = 4;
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
// the stripe round the window of 3 values, a little wider than the window itself
const WINDOW_FROM = 3.822;
const WINDOW_TO = 3.862;
// the settings the story stops at, and the pieces of the page it names
const R_THREE = 3;
const R_SPLIT = 3.25;
const R_FOUR = 3.5;
const R_EIGHT = 3.56;
const R_CHAOS = 3.7;
const SPLITS = firstSplits(logistic, logisticSlope);
const GAP_ONE = Number((SPLITS[1] - SPLITS[0]).toFixed(DIGITS));
const GAP_TWO = Number((SPLITS[2] - SPLITS[1]).toFixed(DIGITS));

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
const C_TOL = 0.004;
const C_HOLD = 2;
const C_PAD = 0.1;

const mainColumns = bifurcation(logistic, R_LO, R_HI, COLS, KEEP, DISCARD, SEED);
const zoomColumns = bifurcation(logistic, ZOOM_R[0], ZOOM_R[1], ZOOM_COLS, ZOOM_KEEP, ZOOM_DISCARD, SEED);
const rossColumns = sweepOf((c) => rossler(ROSS_A, ROSS_B, c), C_LO, C_HI, C_COLS, C_STEP, C_FIRST, C_SHORT, C_KEEP, crossing(1, 0, 0));
const rossValues = rossColumns.flatMap((c) => c.values);
const ROSS_LO = Math.min(...rossValues) - C_PAD;
const ROSS_HI = Math.max(...rossValues) + C_PAD;
/** the c at which the Rossler diagram has 2, 4 and 8 values */
export const ROSS_SPLITS = flowSplits(rossColumns, C_TOL * (ROSS_HI - ROSS_LO), C_HOLD, 3);
const mainDots = dotsOf(mainColumns, 0, 1);
const zoomDots = dotsOf(zoomColumns, ZOOM_V[0], ZOOM_V[1]);
const rossDots = dotsOf(rossColumns, ROSS_LO, ROSS_HI);

// the stage: the diagram of the rule in the upper half, the small chart of its years under it, and the free room beside the chart
const DB: Box = { x0: 14, y0: 34, x1: 96, y1: 62 };
const SC: Box = { x0: 14, y0: 8, x1: 50, y1: 24 };
const xr = (r: number) => DB.x0 + ((r - R_LO) / (R_HI - R_LO)) * (DB.x1 - DB.x0);
const yv = (v: number) => DB.y0 + v * (DB.y1 - DB.y0);
const kx = (k: number) => SC.x0 + (k / YEARS) * (SC.x1 - SC.x0);
const ky = (v: number) => SC.y0 + v * (SC.y1 - SC.y0);
const middle = (a: number, b: number) => (a + b) / 2;

// numbers and names stand this far from their axes, in stage units
const NUM_DROP = 3.4;
const TICK_SIDE = 3.4;
const NAME_SIDE = 1.5;
const NUM_BESIDE = 3;
const ROW_ONE = 3.2;
const R_LOW = 3;
const SETTING_X = 82;
const AXIS_W = 1;
const LINE_W = 1;
const BRACKET_W = 2;
const DOT_PX = 4;
const SHADE_ALPHA = 0.25;

// the bars of the ratio step: the first gap and the second laid along it, one stage unit for BAR_PER of r
const BAR_PER = 89;
const BAR_X0 = 54;
const BAR_H = 3;
const BIG_BASE = 12.5;
const SMALL_BASE = 7.5;
const BRACKET_Y = 26.5;
const BRACKET_NUM_RISE = 2.9;
const RATIO_X = 96;
const RATIO_Y = 19;
const LIMIT_Y = 24.8;
const FEIGENBAUM = 4.669;
const WINDOW_RIGHT = 62;
const SMALLS = Math.ceil(GAP_ONE / GAP_TWO);
const smallW = GAP_TWO * BAR_PER;
const copyW = (k: number) => Math.min(smallW, GAP_ONE * BAR_PER - k * smallW);

// the step of the second system and of the zoom
const ROSS_BOX: Box = { x0: 14, y0: 10, x1: 96, y1: 23 };
const SETTING_C_X = 76;
const CONN_TOP = 27.5;
const C_NO_X = 97.5;
const SMALL_BOX: Box = { x0: 70, y0: 42, x1: 94, y1: 60 };
const WHOLE_X = 82;
const WHOLE_Y = 65.5;
const PIECE_X = 55;
const PIECE_Y = 31;
const ANSWER_X = 50;
const ANSWER_Y = 15;

// the timing of a step in seconds from its entry
const SERIES_AT = 0.6;
const SERIES_OVER = 2;
const LEVEL_AT = 3;
const LINE_OVER = 0.8;
const DOT_AT = 3.8;
const FLY_AT = 4.3;
const FLY_OVER = 1.2;
const DIAG_AT = 5.5;
const FADE = 0.4;
const NAME_AT = 1;
const MOVE_AT = 0.5;
const MOVE_OVER = 1.4;
const NAMES_AT = 2.2;
const COPY_AT = 0.6;
const COPY_GAP = 0.4;

const plain = (v: number) => String(Number(v.toFixed(DIGITS)));
const settingText = (v: number) => `r = ${v.toFixed(2)}`;
const gapText = (v: number) => v.toFixed(DIGITS);

const items = {
  zoom: diagramOf(zoomDots, () => ONE),
  diag: diagramOf(mainDots, () => ONE),
  ross: diagramOf(rossDots, () => TWO),

  dAxX: segmentOf(() => MUTED, AXIS_W),
  dAxY: segmentOf(() => MUTED, AXIS_W),
  lblDR: labelOf(() => MUTED, "center"),
  lblDV: labelOf(() => MUTED, "right"),
  nR0: numberOf(() => MUTED, "left", plain),
  nR1: numberOf(() => MUTED, "center", plain),
  nR2: numberOf(() => MUTED, "center", plain),
  nV0: numberOf(() => MUTED, "right", plain),
  nV1: numberOf(() => MUTED, "right", plain),

  scAxX: segmentOf(() => MUTED, AXIS_W),
  scAxY: segmentOf(() => MUTED, AXIS_W),
  lblSX: labelOf(() => MUTED, "right"),
  lblSY: labelOf(() => MUTED, "right"),
  nS0: numberOf(() => MUTED, "right", plain),
  nS1: numberOf(() => MUTED, "right", plain),
  shade: barOf(() => MUTED),
  lblApproach: labelOf(() => MUTED, "left"),  series: runItem(() => ONE, START, YEARS),
  rNo: numberOf(() => INK, "left", settingText),
  lvl: segmentOf(() => MUTED, 1),
  lvlNo: numberOf(() => INK, "left", plain),
  colDot: dotOf(() => TWO),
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
  winFrame: frameOf(() => TWO, 1),

  brk1: segmentOf(() => TWO, BRACKET_W),
  brk2: segmentOf(() => ONE, BRACKET_W),
  bigBar: barOf(() => TWO),
  s0: barOf(() => ONE),
  s1: barOf(() => ONE),
  s2: barOf(() => ONE),
  s3: barOf(() => ONE),
  s4: barOf(() => ONE),
  nBrk1: numberOf(() => INK, "center", gapText),
  nBrk2: numberOf(() => INK, "center", gapText),
  nLimit: numberOf(() => INK, "right", plain),
  lblRatio: labelOf(() => INK, "right"),

  rAxX: segmentOf(() => MUTED, AXIS_W),
  rAxY: segmentOf(() => MUTED, AXIS_W),
  lblDC: labelOf(() => MUTED, "center"),
  nC0: numberOf(() => MUTED, "left", plain),
  nC1: numberOf(() => MUTED, "right", plain),
  conn0: segmentOf(() => MUTED, 1),
  conn1: segmentOf(() => MUTED, 1),
  conn2: segmentOf(() => MUTED, 1),

  zoomFrame: frameOf(() => TWO, 1),
  lblWhole: labelOf(() => MUTED, "center"),
  lblPiece: labelOf(() => MUTED, "center"),
  lblAnswer: labelOf(() => INK, "center"),
};
type Is = typeof items;

const SMALL_IDS = ["s0", "s1", "s2", "s3", "s4"] as const;
type SmallId = (typeof SMALL_IDS)[number];

const boxPose = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 });
const axisX = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y0 });
const axisY = (b: Box) => ({ x0: b.x0, y0: b.y0, x1: b.x0, y1: b.y1 });
const diagAt = (b: Box, reach: number) => ({ ...boxPose(b), reach });

// the axes of the diagram of the rule: the two lines, their names and the numbers at the ends of r and of the share
const topAxes = {
  dAxX: axisX(DB),
  dAxY: axisY(DB),
  lblDR: { x: SETTING_X, y: DB.y0 - NUM_DROP, text: L("Setting r") },
  lblDV: { x: DB.x0 - NAME_SIDE, y: middle(DB.y0, DB.y1), text: L("Share") },
  nR0: { x: xr(R_LO), y: DB.y0 - NUM_DROP, value: R_LO },
  nR2: { x: xr(R_HI), y: DB.y0 - NUM_DROP, value: R_HI },
  nV0: { x: DB.x0 - TICK_SIDE, y: DB.y0, value: 0 },
  nV1: { x: DB.x0 - TICK_SIDE, y: DB.y1, value: 1 },
};
const tickThree = { nR1: { x: xr(R_THREE), y: DB.y0 - NUM_DROP, value: R_THREE } };
// the axes of the small chart of years
const chartAxes = {
  scAxX: axisX(SC),
  scAxY: axisY(SC),
  lblSX: { x: SC.x1, y: SC.y0 - NUM_DROP, text: L("Year") },
  lblSY: { x: SC.x0 - NAME_SIDE, y: middle(SC.y0, SC.y1), text: L("Share") },
  nS0: { x: SC.x0 - TICK_SIDE, y: SC.y0, value: 0 },
  nS1: { x: SC.x0 - TICK_SIDE, y: SC.y1, value: 1 },
};
/** the run of the rule in the small chart at a setting, with its name above the chart */
const runAt = (r: number, years = YEARS) => ({
  series: { ...boxPose(SC), r, n: years },
  rNo: { x: SC.x1 + NUM_BESIDE, y: SC.y0 + R_LOW, value: r },
});
/** the vertical line at a setting and its number above the diagram, in a row of numbers; a higher row has a longer line */
const splitAt = (id: "A" | "B" | "C" | "D" | "E", r: number, row: number): Pose<Is> => ({
  [`ln${id}`]: { x0: xr(r), y0: DB.y0, x1: xr(r), y1: DB.y1 + row - ROW_ONE },
  [`nLn${id}`]: { x: xr(r), y: DB.y1 + row, value: r },
});

const levelsAt = (r: number) => {
  const run = runOf(r, START, YEARS);
  return [run[YEARS - 1], run[YEARS]].sort((a, b) => a - b);
};

const stripeBox = (): Box => ({ x0: xr(ZOOM_R[0]), y0: yv(ZOOM_V[0]), x1: xr(ZOOM_R[1]), y1: yv(ZOOM_V[1]) });
const windowFrame = { x0: xr(WINDOW_FROM), y0: DB.y0, x1: xr(WINDOW_TO), y1: DB.y1 };

const bracket = (a: number, b: number) => ({ x0: xr(a), y0: BRACKET_Y, x1: xr(b), y1: BRACKET_Y });
const copyPose = (k: number) => ({ x: BAR_X0 + k * smallW + copyW(k) / 2, base: SMALL_BASE, height: BAR_H, width: copyW(k), alpha: 0 });
const copies = Object.fromEntries(SMALL_IDS.slice(0, SMALLS).map((id, k) => [id, copyPose(k)])) as Partial<Record<SmallId, ReturnType<typeof copyPose>>>;
const copyCues: Cue<Is>[] = SMALL_IDS.slice(0, SMALLS).map((id, k) => ({ at: COPY_AT + k * COPY_GAP, item: id, prop: "alpha", to: 1, over: FADE }));

const ratioPose = {
  ...splitAt("A", R_THREE, ROW_ONE),
  ...splitAt("B", SPLITS[1], ROW_ONE),
  ...splitAt("C", SPLITS[2], ROW_ONE),
  brk1: bracket(R_THREE, SPLITS[1]),
  brk2: bracket(SPLITS[1], SPLITS[2]),
  nBrk1: { x: middle(xr(R_THREE), xr(SPLITS[1])), y: BRACKET_Y + BRACKET_NUM_RISE, value: GAP_ONE },
  nBrk2: { x: middle(xr(SPLITS[1]), xr(SPLITS[2])), y: BRACKET_Y + BRACKET_NUM_RISE, value: GAP_TWO },
  nLimit: { x: RATIO_X, y: LIMIT_Y, value: FEIGENBAUM },
  bigBar: { x: BAR_X0 + (GAP_ONE * BAR_PER) / 2, base: BIG_BASE, height: BAR_H, width: GAP_ONE * BAR_PER },
  lblRatio: { x: RATIO_X, y: RATIO_Y, text: `${gapText(GAP_ONE)} ÷ ${gapText(GAP_TWO)} ≈ ${(GAP_ONE / GAP_TWO).toFixed(1)}` },
  ...copies,
};

/** a vertical line of the second system's diagram at its c, from the top map's split down to the bottom map's */
const connectorAt = (k: number) => ({
  x0: xr(SPLITS[k]),
  y0: CONN_TOP,
  x1: ROSS_BOX.x0 + ((ROSS_SPLITS[k] - C_LO) / (C_HI - C_LO)) * (ROSS_BOX.x1 - ROSS_BOX.x0),
  y1: ROSS_BOX.y1,
});

/** the zoomed piece fills the map's place, and the whole map stands small in the corner */
const zoomedPose: Pose<Is> = {
  diag: diagAt(SMALL_BOX, ALL_COLS),
  zoom: { ...diagAt(DB, ZOOM_COLS - 1), alpha: 1 },
  lblWhole: { x: WHOLE_X, y: WHOLE_Y, text: L("Whole map") },
  lblPiece: { x: PIECE_X, y: PIECE_Y, text: L("Zoomed piece") },
};

// on the zoom step the old picture's labels fade first; then the whole map moves to the corner, the piece fills its place and the names come in
const zoomCues: Cue<Is>[] = [
  { at: MOVE_AT, item: "diag", prop: "x0", to: SMALL_BOX.x0, over: MOVE_OVER },
  { at: MOVE_AT, item: "diag", prop: "y0", to: SMALL_BOX.y0, over: MOVE_OVER },
  { at: MOVE_AT, item: "diag", prop: "x1", to: SMALL_BOX.x1, over: MOVE_OVER },
  { at: MOVE_AT, item: "diag", prop: "y1", to: SMALL_BOX.y1, over: MOVE_OVER },
  { at: MOVE_AT, item: "zoom", prop: "x0", to: DB.x0, over: MOVE_OVER },
  { at: MOVE_AT, item: "zoom", prop: "y0", to: DB.y0, over: MOVE_OVER },
  { at: MOVE_AT, item: "zoom", prop: "x1", to: DB.x1, over: MOVE_OVER },
  { at: MOVE_AT, item: "zoom", prop: "y1", to: DB.y1, over: MOVE_OVER },
  { at: MOVE_AT, item: "zoom", prop: "alpha", to: 1, over: MOVE_OVER },
  { at: NAMES_AT, item: "lblWhole", prop: "alpha", to: 1, over: FADE },
  { at: NAMES_AT, item: "lblPiece", prop: "alpha", to: 1, over: FADE },
];

export const scene = defineScene({
  items,
  steps: [
    {
      id: "column",
      pose: {
        diag: { ...diagAt(DB, 0), alpha: 0 },
        ...topAxes,
        ...chartAxes,
        shade: { x: kx(APPROACH / 2), base: SC.y0, height: SC.y1 - SC.y0, width: kx(APPROACH) - kx(0), alpha: SHADE_ALPHA },
        lblApproach: { x: SC.x0, y: SC.y0 - NUM_DROP, text: L("Approach") },
        series: { ...boxPose(SC), r: R_LO, n: 0 },
        lvl: { x0: SC.x0, y0: ky(LEVEL), x1: SC.x1, y1: ky(LEVEL), draw: 0 },
        lvlNo: { x: SC.x1 + NUM_BESIDE, y: ky(LEVEL), value: LEVEL, alpha: 0 },
        colDot: { x: SC.x1, y: ky(LEVEL), size: DOT_PX, alpha: 0 },
      },
      cues: [
        { at: SERIES_AT, item: "series", prop: "n", to: YEARS, over: SERIES_OVER },
        { at: LEVEL_AT, item: "lvl", prop: "draw", to: 1, over: LINE_OVER },
        { at: LEVEL_AT, item: "lvlNo", prop: "alpha", to: 1, over: FADE },
        { at: DOT_AT, item: "colDot", prop: "alpha", to: 1, over: FADE },
        { at: FLY_AT, item: "colDot", prop: "x", to: xr(R_LO), over: FLY_OVER },
        { at: FLY_AT, item: "colDot", prop: "y", to: yv(LEVEL), over: FLY_OVER },
        { at: DIAG_AT, item: "diag", prop: "alpha", to: 1, over: FADE },
      ],
    },
    {
      id: "sweep",
      pose: { diag: diagAt(DB, 0), ...topAxes, ...tickThree, ...chartAxes, ...runAt(R_LO) },
      acts: ["sweep"],
    },
    {
      id: "split",
      pose: { diag: diagAt(DB, colOf(R_THREE)), ...topAxes, ...tickThree, ...chartAxes, ...runAt(R_THREE), ...splitAt("A", R_THREE, ROW_ONE) },
      acts: ["split"],
    },
    {
      id: "again",
      pose: { diag: diagAt(DB, colOf(R_SPLIT)), ...topAxes, ...tickThree, ...chartAxes, ...runAt(R_SPLIT), ...splitAt("A", R_THREE, ROW_ONE) },
      acts: ["again"],
    },
    {
      id: "ratio",
      pose: { diag: diagAt(DB, colOf(R_EIGHT)), ...topAxes, ...tickThree, ...ratioPose },
      cues: copyCues,
    },
    {
      id: "chaos",
      pose: { diag: diagAt(DB, colOf(R_EIGHT)), ...topAxes, ...tickThree, ...chartAxes, ...runAt(R_FOUR), rNo: { ...runAt(R_FOUR).rNo, alpha: 0 } },
      cues: [{ at: NAME_AT, item: "rNo", prop: "alpha", to: 1, over: FADE }],
      acts: ["chaos"],
    },
    {
      id: "window",
      pose: {
        diag: diagAt(DB, ALL_COLS),
        ...topAxes,
        ...tickThree,
        ...chartAxes,
        scAxX: axisX({ ...SC, x1: WINDOW_RIGHT }),
        series: { ...boxPose({ ...SC, x1: WINDOW_RIGHT }), r: WINDOW_R, n: YEARS },
        ...splitAt("E", WINDOW_R, ROW_ONE),
        winFrame: windowFrame,
      },
    },
    {
      id: "other",
      pose: { diag: diagAt(DB, ALL_COLS), ...topAxes, ...tickThree },
      acts: ["other"],
    },
    {
      id: "zoom",
      pose: {
        diag: diagAt(DB, ALL_COLS),
        zoom: { ...boxPose(stripeBox()), reach: ZOOM_COLS - 1, alpha: 0 },
        zoomFrame: boxPose(stripeBox()),
        lblWhole: { x: WHOLE_X, y: WHOLE_Y, text: L("Whole map"), alpha: 0 },
        lblPiece: { x: PIECE_X, y: PIECE_Y, text: L("Zoomed piece"), alpha: 0 },
      },
      cues: zoomCues,
      acts: ["zoom"],
    },
    {
      id: "next",
      pose: { ...zoomedPose, lblAnswer: { x: ANSWER_X, y: ANSWER_Y, text: L("Splits at r = 3, 3.449 and 3.544, then chaos") } },
    },
  ],
  acts: {
    sweep: {
      start: 1,
      pose: (v: number) => (v > 0 ? { diag: diagAt(DB, colOf(R_THREE)), ...runAt(R_THREE) } : {}),
    },
    split: {
      start: 1,
      pose: (v: number) => {
        if (v <= 0) return {};
        const [low, high] = levelsAt(R_SPLIT);
        return {
          diag: diagAt(DB, colOf(R_SPLIT)),
          ...runAt(R_SPLIT),
          tie1: { x0: SC.x1, y0: ky(low), x1: xr(R_SPLIT), y1: yv(low) },
          tie2: { x0: SC.x1, y0: ky(high), x1: xr(R_SPLIT), y1: yv(high) },
        };
      },
    },
    again: {
      start: 1,
      pose: (v: number) => (v > 0 ? { diag: diagAt(DB, colOf(R_EIGHT)), ...runAt(R_FOUR), ...splitAt("B", SPLITS[1], ROW_ONE), ...splitAt("C", SPLITS[2], ROW_ONE) } : {}),
    },
    chaos: {
      start: 1,
      pose: (v: number) => (v > 0 ? { diag: diagAt(DB, ALL_COLS), ...runAt(R_CHAOS), ...splitAt("D", ACCUMULATION, ROW_ONE) } : {}),
    },
    other: {
      start: 1,
      pose: (v: number) =>
        v > 0
          ? {
              ross: { ...diagAt(ROSS_BOX, ALL_COLS), alpha: 1 },
              rAxX: axisX(ROSS_BOX),
              rAxY: axisY(ROSS_BOX),
              lblDC: { x: SETTING_C_X, y: ROSS_BOX.y0 - NUM_DROP, text: L("Setting c") },
              nC0: { x: ROSS_BOX.x0, y: ROSS_BOX.y0 - NUM_DROP, value: C_LO },
              nC1: { x: C_NO_X, y: ROSS_BOX.y0 - NUM_DROP, value: C_HI },
              conn0: connectorAt(0),
              conn1: connectorAt(1),
              conn2: connectorAt(2),
            }
          : {},
    },
    zoom: {
      start: 1,
      pose: (v: number) => ({ zoom: { reach: v > 0 ? ZOOM_COLS - 1 : 0 } }),
    },
  },
  links: [
    { item: "rNo", prop: "value", of: (read) => read.value("series", "r") },
    { item: "zoomFrame", prop: "x0", of: (read) => read.value("diag", "x0") + ((ZOOM_R[0] - R_LO) / (R_HI - R_LO)) * (read.value("diag", "x1") - read.value("diag", "x0")) },
    { item: "zoomFrame", prop: "x1", of: (read) => read.value("diag", "x0") + ((ZOOM_R[1] - R_LO) / (R_HI - R_LO)) * (read.value("diag", "x1") - read.value("diag", "x0")) },
    { item: "zoomFrame", prop: "y0", of: (read) => read.value("diag", "y0") + ZOOM_V[0] * (read.value("diag", "y1") - read.value("diag", "y0")) },
    { item: "zoomFrame", prop: "y1", of: (read) => read.value("diag", "y0") + ZOOM_V[1] * (read.value("diag", "y1") - read.value("diag", "y0")) },
  ],
});
