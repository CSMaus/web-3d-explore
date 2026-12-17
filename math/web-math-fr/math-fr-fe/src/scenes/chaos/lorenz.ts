import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { counterItem, deskItem, digitsItem, gapItem, legendItem, lostItem, noteOf, paperItem, potItem, roundedItem, scaleItem, splitAt, stepsItem, tapeItem } from "@/scenes/chaos/lorenzItems";
import { defineScene } from "@/scenes/stage/engine";
import { dotOf } from "@/scenes/stage/items";
import type { Cue, CustomItem, LayerItem, Read } from "@/scenes/stage/types";
import { GAP, HEATS, MEDIUM, PAPER_FROM, PAPER_SPAN, STRONG, WEAK, axisSpots, headAt, heatNear, rolledAt, rollAt, spinAt, startDigits, stepsMade, weatherPartedAt, wingSpots } from "@/systems/lorenzStory";

// what the reader can choose: the digits measured, and the heating by its place in the list of heatings
export const DIGITS_RANGE = { min: startDigits(), max: startDigits() + 3, step: 1 };
export const HEAT_START = HEATS.indexOf(MEDIUM);
/** how many units of time the run of both starts covers when the reader sets it going, and its pace in units of time a second */
export const RUN_SPAN = 24;
export const RUN_PACE = 2.5;

// the story's time in units of the system's time: where each step stops the first start, and the seconds each move takes
const MODEL_END = 10;
const WINGS_END = 32;
const MODEL_OVER = MODEL_END / RUN_PACE;
const WINGS_OVER = 4;
const REWIND_OVER = 4;
const TAPE_OVER = 4;
const TAPE_GAP = 0.5;
const BEGIN = 0.5;
const DIM = 0.3;
const HEAD_DIM = 0.4;
// where the two starts are told apart: the older trace is faint and only the last stretch of each path is strong
const OLDER = 0.25;
const TRAIL = 1.4;

// the strip of weather: the seconds it takes to print, and to type the second run in
const PRINT_OVER = 6;
const TYPE_OVER = 5;
const PARTED_AT = ((weatherPartedAt() - PAPER_FROM) / (PAPER_SPAN - PAPER_FROM)) * TYPE_OVER;
const SHOW_OVER = 0.5;
// the clock of the pots that need no start: back to 0, then on to the end of the path
const CLOCK_END = 32;
const CLOCK_OVER = 13;
const CLOCK_BACK = 0.6;
// the steady roll turns once in this many seconds; a time source is the space of states while it shows
const ROLL_PERIOD = 2;
const HALF = 0.5;
// the flame of each heating the reader can choose
const FIRE = [0.3, 0.6, 1];
const YEAR_DESK = 1961;
const YEAR_BUTTERFLY = 1972;
export { YEAR_BUTTERFLY, YEAR_DESK };

type Box = { x0: number; y0: number; x1: number; y1: number };
const box = (x0: number, y0: number, x1: number, y1: number): Box => ({ x0, y0, x1, y1 });

// where the parts of the picture stand on the wide stage, 130 by 75 units: the person and the strip, the pot, the space of states, the foot
const WIDE = {
  desk: box(2, 6, 44, 74),
  paper: box(48, 12, 128, 50),
  rounded: box(50, 54, 128, 73),
  corner: box(104, 52, 128, 72),
  pot: box(4, 8, 100, 72),
  legend: box(104, 28, 128, 52),
  wildPot: box(17, 22, 113, 72),
  flips: box(4, 6, 126, 18),
  side: box(3, 10, 45, 68),
  space: box(50, 6, 128, 70),
  askSide: box(3, 28, 45, 72),
  askSpace: box(50, 26, 128, 72),
  tape: box(3, 4, 127, 22),
  pot1: box(2, 34, 30, 72),
  pot2: box(32, 34, 60, 72),
  gap: box(2, 22, 60, 28),
  pairSpace: box(64, 6, 128, 70),
  digitsPot1: box(2, 42, 30, 72),
  digitsPot2: box(32, 42, 60, 72),
  digitsGap: box(2, 29, 60, 35),
  steps: box(2, 24, 60, 28),
  gonePot1: box(2, 46, 30, 72),
  gonePot2: box(32, 46, 60, 72),
  goneTape: box(2, 15, 60, 36),
  scale: box(2, 3, 128, 72),
  all: box(2, 8, 128, 62),
  calmPot: box(2, 32, 58, 72),
  calmDigits: box(2, 17, 58, 30),
  calmSpace: box(62, 23, 128, 72),
  calmLost: box(2, 5, 128, 16),
  nextSpace: box(2, 23, 128, 72),
};
// and on the narrow stage, 100 by 100, where the zones stand one under another
const NARROW = {
  desk: box(2, 60, 32, 98),
  paper: box(2, 8, 98, 50),
  rounded: box(34, 54, 98, 98),
  corner: box(60, 2, 98, 14),
  pot: box(4, 16, 96, 98),
  rollPot: box(4, 22, 96, 98),
  legend: box(4, 6, 96, 18),
  wildPot: box(4, 28, 96, 98),
  flips: box(2, 14, 98, 24),
  side: box(6, 60, 94, 98),
  space: box(2, 2, 98, 48),
  askSide: box(6, 75, 94, 98),
  tape: box(2, 50, 98, 73),
  pot1: box(2, 66, 48, 98),
  pot2: box(52, 66, 98, 98),
  gap: box(2, 52, 98, 58),
  pairSpace: box(2, 2, 98, 46),
  digitsPot1: box(2, 72, 48, 98),
  digitsPot2: box(52, 72, 98, 98),
  digitsGap: box(2, 58, 98, 64),
  digitsSteps: box(2, 50, 98, 54),
  digitsSpace: box(2, 8, 98, 41),
  gonePot1: box(2, 74, 48, 98),
  gonePot2: box(52, 74, 98, 98),
  goneTape: box(2, 38, 98, 67),
  goneSpace: box(2, 2, 98, 35),
  scale: box(2, 4, 98, 96),
  all: box(2, 12, 98, 84),
  calmPot: box(2, 70, 52, 98),
  calmDigits: box(54, 70, 98, 98),
  calmSpace: box(2, 31, 98, 66),
  calmLost: box(2, 8, 98, 23),
  nextSpace: box(2, 31, 98, 80),
};

// the size of the wide stage and of the narrow one: the space of states is drawn under the canvas, so it is given as shares of the stage too
const WIDE_SIZE = { w: 130, h: 75 };
const NARROW_SIZE = { w: 100, h: 100 };
const framed = (at: Box, size: { w: number; h: number }) => ({ ...at, fx0: at.x0 / size.w, fx1: at.x1 / size.w, fy0: 1 - at.y1 / size.h, fy1: 1 - at.y0 / size.h });

const SPACE_PROPS = ["x0", "y0", "x1", "y1", "fx0", "fy0", "fx1", "fy1", "tau", "tau2", "from", "a1", "a2", "h1", "h2", "heat", "gap", "older", "trail", "keep"] as const;
type SpaceProp = (typeof SPACE_PROPS)[number];
const space: LayerItem<SpaceProp> = {
  kind: "layer",
  props: SPACE_PROPS,
  marks: (_ctx, p) => [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }],
};
const clock: CustomItem<"t"> = { kind: "custom", props: ["t"], draw: () => {}, marks: () => [] };

const items = {
  space,
  clock,
  desk: deskItem,
  paper: paperItem,
  rounded: roundedItem,
  pot1: potItem,
  pot2: potItem,
  legend: legendItem,
  gap: gapItem,
  digits: digitsItem,
  lost: lostItem,
  runTape: tapeItem,
  startTape: tapeItem,
  flipTape: tapeItem,
  scale: scaleItem,
  steps: stepsItem,
  lblSplit: noteOf(() => L("Parted"), () => INK, "center"),
  lblButterfly: noteOf(() => L("Butterfly effect"), () => INK, "center"),
  lblState: noteOf(() => L("Point in x, y, z space"), () => MUTED, "center"),
  lblFirst: noteOf(() => L("First start"), () => ONE, "center"),
  lblSecond: noteOf(() => L("Second start"), () => TWO, "center"),
  tagFirst: noteOf(() => L("First start"), () => ONE, "left"),
  tagSecond: noteOf(() => L("Second start"), () => TWO, "left"),
  endFirst: noteOf(() => L("First start"), () => ONE, "right"),
  topSecond: noteOf(() => L("Second start"), () => TWO, "center"),
  wingRight: noteOf(() => L("Anticlockwise"), () => INK, "left"),
  wingLeft: noteOf(() => L("Clockwise"), () => INK, "right"),
  lblPot1: noteOf(() => L("First pot"), () => ONE, "center"),
  lblPot2: noteOf(() => L("Second pot"), () => TWO, "center"),
  lblMid: noteOf(() => L("Digits left"), () => INK, "left"),
  lblX: noteOf(() => "x", () => INK, "center"),
  lblY: noteOf(() => "y", () => MUTED, "center"),
  lblZ: noteOf(() => "z", () => SKY, "center"),
  turnsNo: counterItem,
  headA: dotOf(() => ONE),
  headB: dotOf(() => TWO),
};
type Is = typeof items;

/** the space of states: where it stands, how far each start has run, and how strongly each line and point is drawn */
const spacePose = (own: Partial<Record<SpaceProp, number>> = {}, at: Box = WIDE.space) => ({ ...framed(at, WIDE_SIZE), a1: 0, a2: 0, h1: 0, h2: 0, tau: 0, tau2: 0, from: 0, heat: STRONG, gap: 1, older: 1, trail: 0, keep: 0, ...own });
/** the box of the space of states on the narrow stage */
const narrowSpace = (at: Box) => framed(at, NARROW_SIZE);
const BOTH = { a1: 1, a2: 1, h1: 1, h2: 1 };
const AT_END = { ...BOTH, tau: WINGS_END, tau2: WINGS_END };

/** a pot in its box: the flame, the heat on its way up, the water going round, and the words for them */
const potPose = (at: Box, own: Partial<Record<"fire" | "rise" | "swirl" | "say" | "heat", number>> = {}) => ({ ...at, fire: 1, rise: 0, swirl: 1, say: 1, heat: STRONG, ...own });
/** a start moves to a time of its path over a number of seconds, from the entry of the step */
const runTo = (prop: "tau" | "tau2", to: number, over: number): Cue<Is> => ({ at: 0, item: "space", prop, to, over });
/** the clock of the pots on their own goes back to 0 and runs to the end */
const startClock: Cue<Is>[] = [
  { at: 0, item: "clock", prop: "t", to: 0, over: CLOCK_BACK },
  { at: CLOCK_BACK, item: "clock", prop: "t", to: CLOCK_END, over: CLOCK_OVER },
];

// the names of the axes stand this far past the end of each axis and this far from the edge of the picture, on each stage
const AXIS = { wide: { past: 3, edge: 1.5 }, narrow: { past: 5, edge: 2.5 } };
/** the names of the axes of the space of states, in the colours of the axes, each at the end of its own axis */
const axisNames = (at: Box, narrow: boolean, rho = STRONG) => {
  const { past, edge } = narrow ? AXIS.narrow : AXIS.wide;
  const [x, y, z] = axisSpots(at, past, edge, rho);
  return { lblX: { x: x[0], y: x[1] }, lblY: { x: y[0], y: y[1] }, lblZ: { x: z[0], y: z[1] } };
};
// where the name of the space stands: under the picture on the wide stage, between the pot and the picture on the narrow one
const STATE_WIDE = { x: 89, y: 72.8 };
const STATE_NARROW = { x: 50, y: 54 };

// the large dots over the points of the starts, in pixels, and the room a name keeps from its dot and from the edge, on each stage
const DOT_ONE = 6;
const DOT_BIG = 9;
const DOT_SMALL = 5;
const DOT_PAIR = 8;
// the names beside the points: how far a name stands from its point, how far the two names of one point stand above and
// under their middle line and how far that line is lifted, how far a name over a point stands over it, how far a wing's
// name stands over the wing, how wide the longest name is, the room kept from the edge of the picture, and half the
// width of a name set in a corner under the picture
const NAME = {
  wide: { gap: 3.2, rise: 1.7, lift: 0.6, over: 3.6, wing: 3, width: 16, edge: 1, half: 9 },
  narrow: { gap: 6.5, rise: 2.6, lift: 1.2, over: 6.5, wing: 4.5, width: 30, edge: 2, half: 16 },
};
// two points nearer than this on the stage are shown as one, with their names stacked
const APART = 6;
const keep = (v: number, least: number, most: number) => Math.max(least, Math.min(most, v));

/** the one start at a time of its path: a large dot over its point in the picture of the space of states */
const oneStart = (at: Box, tau: number, alpha: number) => {
  const [x, y] = headAt(0, tau, at);
  return { headA: { x, y, size: DOT_ONE, trail: 0, alpha } };
};
/**
 * the two starts at a time of their paths, a heating and a stage: a large dot over each point, the second drawn smaller so
 * the first shows round it. points that stand together have their two names stacked to the right of them; points
 * apart have the name of the first to the left of its point and the name of the second over its own. the names not used are hidden
 */
const startMarks = (at: Box, narrow: boolean, tau: number, rho: number, sizes: [number, number], alpha: number) => {
  const { gap, rise, lift, over, width, edge } = narrow ? NAME.narrow : NAME.wide;
  const [a, b] = [headAt(0, tau, at, rho), headAt(GAP, tau, at, rho)];
  const apart = Math.hypot(a[0] - b[0], a[1] - b[1]) > APART;
  const shown = (on: boolean) => (on ? alpha : 0);
  const start = (x: number) => keep(x + gap, at.x0 + edge, at.x1 - width - edge);
  const end = (x: number) => keep(x - gap, at.x0 + width + edge, at.x1 - edge);
  const middle = (x: number) => keep(x, at.x0 + width / 2 + edge, at.x1 - width / 2 - edge);
  const along = (y: number) => keep(y, at.y0 + edge + rise, at.y1 - edge - rise);
  const line = along(a[1] + lift);
  const pose = {
    headA: { x: a[0], y: a[1], size: sizes[0], trail: 0, alpha },
    headB: { x: b[0], y: b[1], size: sizes[1], trail: 0, alpha },
    tagFirst: { x: start(a[0]), y: line + rise, alpha: shown(!apart) },
    tagSecond: { x: start(a[0]), y: line - rise, alpha: shown(!apart) },
    endFirst: { x: end(a[0]), y: along(a[1]), alpha: shown(apart) },
    topSecond: { x: middle(b[0]), y: along(b[1] + over), alpha: shown(apart) },
  };
  return { pose, apart };
};
/** the two names of the colours of the starts, under a picture of the space of states, at its two sides */
const startNames = (at: Box, narrow: boolean, y: number) => {
  const { half } = narrow ? NAME.narrow : NAME.wide;
  return { lblFirst: { x: at.x0 + half, y }, lblSecond: { x: at.x1 - half, y } };
};
/** the dot of the first start comes up once its point has got where it is going */
const showOne = (at: number): Cue<Is>[] => [{ at, item: "headA", prop: "alpha", to: 1, over: SHOW_OVER }];
/** the dots of both starts and the names in use come up once the points have got where they are going */
const showTwo = (at: number, apart: boolean): Cue<Is>[] => [
  { at, item: "headA", prop: "alpha", to: 1, over: SHOW_OVER },
  { at, item: "headB", prop: "alpha", to: 1, over: SHOW_OVER },
  apart ? { at, item: "endFirst", prop: "alpha", to: 1, over: SHOW_OVER } : { at, item: "tagFirst", prop: "alpha", to: 1, over: SHOW_OVER },
  apart ? { at, item: "topSecond", prop: "alpha", to: 1, over: SHOW_OVER } : { at, item: "tagSecond", prop: "alpha", to: 1, over: SHOW_OVER },
];

/** the names of the two wings come up once the path is drawn */
const showWings = (at: number): Cue<Is>[] => [
  { at, item: "wingRight", prop: "alpha", to: 1, over: SHOW_OVER },
  { at, item: "wingLeft", prop: "alpha", to: 1, over: SHOW_OVER },
];

/** the names of the two wings, over the highest point of each: the right wing's name starts where the wing is nearest the middle, the left wing's ends there */
const wingNames = (at: Box, narrow: boolean, alpha: number) => {
  const { wing } = narrow ? NAME.narrow : NAME.wide;
  const spots = wingSpots(WINGS_END, at);
  return {
    wingRight: { x: spots.right.near, y: spots.right.top + wing, alpha },
    wingLeft: { x: spots.left.near, y: spots.left.top + wing, alpha },
  };
};

/** once the starts are set going the dots and the names that stood on the point they start from go; the moving points are drawn under the canvas */
const fadeMarks = (time: number) => {
  const alpha = time > 0 ? 0 : 1;
  return { headA: { alpha }, headB: { alpha }, tagFirst: { alpha }, tagSecond: { alpha } };
};

/** the dots and the names of the two starts of the calm step at the heating whose index is k */
const calmMarks = (at: Box, narrow: boolean, k: number) => startMarks(at, narrow, WINGS_END, HEATS[Math.round(k)], [DOT_BIG, DOT_SMALL], 1).pose;

/** the strip with both weathers whole, and the column where they part marked */
const PAPER_DONE = { a: PAPER_SPAN, b: PAPER_SPAN, mark: 1 };
const splitName = (at: Box, y: number) => ({ lblSplit: { x: splitAt(at)[0], y } });
const SPLIT_Y = 7;
const SPLIT_Y_NARROW = 4;

/** the time a pot is turned by: that of the space of states while it shows, else that of the pot's own clock */
const timeOf = (read: Read<Is>, key: "tau" | "tau2") => (read.alpha("space") > HALF ? read.value("space", key) : read.value("clock", "t"));
/** the turns of a pot: still in weak heating, steady in medium, the roll of the path in strong */
const turning = (heat: number, time: number, loop: number, gap: number) => {
  const h = heatNear(heat);
  return h === WEAK ? 0 : h === MEDIUM ? loop : rollAt(h, time, gap);
};
const spinning = (heat: number, time: number, gap: number) => {
  const h = heatNear(heat);
  return h === WEAK ? 0 : h === MEDIUM ? 1 : spinAt(h, time, gap);
};

/** the pose a heating index gives a pot */
const heated = (k: number) => ({ pot1: { heat: HEATS[Math.round(k)], fire: FIRE[Math.round(k)] } });

// the height of the name of the butterfly effect over the strip, on each stage
const BUTTERFLY_Y = 66;
const BUTTERFLY_Y_NARROW = 92;

export const scene = defineScene({
  items,
  narrow: NARROW_SIZE,
  wide: WIDE_SIZE,
  steps: [
    {
      id: "desk",
      pose: { desk: WIDE.desk, paper: { ...WIDE.paper, a: 0, b: 0, mark: 0 } },
      cues: [{ at: 0, item: "paper", prop: "a", to: PAPER_SPAN, over: PRINT_OVER }],
      narrow: { desk: NARROW.desk, paper: NARROW.paper },
    },
    {
      id: "coffee",
      pose: {
        desk: WIDE.desk,
        paper: { ...WIDE.paper, a: PAPER_SPAN, b: PAPER_FROM, mark: 1 },
        lblSplit: { x: splitAt(WIDE.paper)[0], y: SPLIT_Y, alpha: 0 },
      },
      cues: [
        { at: 0, item: "paper", prop: "b", to: PAPER_SPAN, over: TYPE_OVER },
        { at: PARTED_AT, item: "lblSplit", prop: "alpha", to: 1, over: SHOW_OVER },
      ],
      narrow: { desk: NARROW.desk, paper: NARROW.paper, lblSplit: { x: splitAt(NARROW.paper)[0], y: SPLIT_Y_NARROW } },
    },
    {
      id: "rounding",
      pose: {
        desk: WIDE.desk,
        paper: { ...WIDE.paper, ...PAPER_DONE },
        rounded: { ...WIDE.rounded, tx: splitAt(WIDE.paper)[0], ty: splitAt(WIDE.paper)[1] },
        ...splitName(WIDE.paper, SPLIT_Y),
      },
      narrow: {
        desk: NARROW.desk,
        paper: NARROW.paper,
        rounded: { ...NARROW.rounded, tx: splitAt(NARROW.paper)[0], ty: splitAt(NARROW.paper)[1] },
        lblSplit: { x: splitAt(NARROW.paper)[0], y: SPLIT_Y_NARROW },
      },
    },
    {
      id: "pot",
      pose: {
        pot1: potPose(WIDE.pot, { rise: 0, swirl: 0, say: 0 }),
        paper: { ...WIDE.corner, ...PAPER_DONE },
      },
      narrow: { pot1: NARROW.pot, paper: NARROW.corner },
    },
    {
      id: "still",
      pose: { pot1: potPose(WIDE.pot, { fire: FIRE[0], rise: 1, say: 0, heat: WEAK }), clock: { t: 0 } },
      cues: startClock,
      acts: ["heatLow"],
      narrow: { pot1: NARROW.pot },
    },
    {
      id: "roll",
      pose: { pot1: potPose(WIDE.pot, { fire: FIRE[1], rise: 1, heat: MEDIUM }), legend: WIDE.legend, clock: { t: 0 } },
      cues: startClock,
      acts: ["heatMid"],
      narrow: { pot1: NARROW.rollPot, legend: NARROW.legend },
    },
    {
      id: "wild",
      pose: {
        pot1: potPose(WIDE.wildPot, { rise: 1 }),
        flipTape: { ...WIDE.flips, t1: 0, t2: 0, other: 0, rows: 1, names: 0, heat: STRONG },
        clock: { t: 0 },
      },
      cues: startClock,
      acts: ["heatHigh"],
      narrow: { pot1: NARROW.wildPot, flipTape: NARROW.flips },
    },
    {
      id: "model",
      pose: {
        space: spacePose({ a1: 1, h1: 1, older: OLDER, trail: 1, keep: TRAIL }),
        pot1: potPose(WIDE.side),
        lblState: STATE_WIDE,
        ...axisNames(WIDE.space, false),
        ...oneStart(WIDE.space, MODEL_END, 0),
      },
      cues: [runTo("tau", MODEL_END, MODEL_OVER), ...showOne(MODEL_OVER)],
      narrow: {
        space: narrowSpace(NARROW.space),
        pot1: NARROW.side,
        lblState: STATE_NARROW,
        ...axisNames(NARROW.space, true),
        ...oneStart(NARROW.space, MODEL_END, 0),
      },
    },
    {
      id: "wings",
      pose: {
        space: spacePose({ a1: 1, h1: 1, tau: WINGS_END }),
        pot1: potPose(WIDE.side),
        lblState: STATE_WIDE,
        ...axisNames(WIDE.space, false),
        ...oneStart(WIDE.space, WINGS_END, 0),
        ...wingNames(WIDE.space, false, 0),
      },
      cues: [runTo("tau", WINGS_END, WINGS_OVER), ...showOne(WINGS_OVER), ...showWings(WINGS_OVER)],
      narrow: {
        space: narrowSpace(NARROW.space),
        pot1: NARROW.side,
        lblState: STATE_NARROW,
        ...axisNames(NARROW.space, true),
        ...oneStart(NARROW.space, WINGS_END, 0),
        ...wingNames(NARROW.space, true, 0),
      },
    },
    {
      id: "question",
      pose: {
        space: spacePose({ a1: 1, h1: 1, tau: WINGS_END }, WIDE.askSpace),
        pot1: potPose(WIDE.askSide),
        runTape: { ...WIDE.tape, t1: 0, t2: 0, other: 0, rows: 2, names: 1, heat: STRONG },
        ...axisNames(WIDE.askSpace, false),
        ...oneStart(WIDE.askSpace, WINGS_END, 1),
      },
      cues: [
        runTo("tau", WINGS_END, WINGS_OVER),
        { at: BEGIN, item: "runTape", prop: "t1", to: 32, over: TAPE_OVER },
        { at: BEGIN + TAPE_OVER + TAPE_GAP, item: "runTape", prop: "t2", to: 32, over: TAPE_OVER },
      ],
      narrow: {
        space: narrowSpace(NARROW.space),
        pot1: NARROW.askSide,
        runTape: NARROW.tape,
        ...axisNames(NARROW.space, true),
        ...oneStart(NARROW.space, WINGS_END, 1),
      },
    },
    {
      id: "twin",
      pose: {
        space: spacePose({ h1: 1, h2: 1 }, WIDE.pairSpace),
        pot1: potPose(WIDE.pot1, { say: 0 }),
        pot2: potPose(WIDE.pot2, { say: 0 }),
        gap: { ...WIDE.gap, t: 0, heat: STRONG },
        lblPot1: { x: 16, y: 30.5 },
        lblPot2: { x: 46, y: 30.5 },
        ...startMarks(WIDE.pairSpace, false, 0, STRONG, [DOT_BIG, DOT_SMALL], 0).pose,
      },
      cues: [runTo("tau", 0, REWIND_OVER), runTo("tau2", 0, REWIND_OVER), ...showTwo(REWIND_OVER, false)],
      narrow: {
        space: narrowSpace(NARROW.pairSpace),
        pot1: NARROW.pot1,
        pot2: NARROW.pot2,
        gap: NARROW.gap,
        lblPot1: { x: 25, y: 62 },
        lblPot2: { x: 75, y: 62 },
        ...startMarks(NARROW.pairSpace, true, 0, STRONG, [DOT_BIG, DOT_SMALL], 0).pose,
      },
    },
    {
      id: "digits",
      pose: {
        space: spacePose(BOTH, WIDE.pairSpace),
        pot1: potPose(WIDE.digitsPot1, { say: 0 }),
        pot2: potPose(WIDE.digitsPot2, { say: 0 }),
        gap: { ...WIDE.digitsGap, t: 0, heat: STRONG },
        steps: { ...WIDE.steps, value: 0 },
        turnsNo: { x: 2, y: 19 },
        lblPot1: { x: 16, y: 38.5 },
        lblPot2: { x: 46, y: 38.5 },
        ...startMarks(WIDE.pairSpace, false, 0, STRONG, [DOT_BIG, DOT_SMALL], 1).pose,
      },
      acts: ["run"],
      narrow: {
        space: narrowSpace(NARROW.digitsSpace),
        pot1: NARROW.digitsPot1,
        pot2: NARROW.digitsPot2,
        gap: NARROW.digitsGap,
        steps: { ...NARROW.digitsSteps, value: 0 },
        turnsNo: { x: 2, y: 45 },
        lblPot1: { x: 25, y: 68.5 },
        lblPot2: { x: 75, y: 68.5 },
        ...startMarks(NARROW.digitsSpace, true, 0, STRONG, [DOT_BIG, DOT_SMALL], 1).pose,
      },
    },
    {
      id: "gone",
      pose: {
        space: spacePose({ ...AT_END, older: OLDER, trail: 1, keep: TRAIL }, WIDE.pairSpace),
        pot1: potPose(WIDE.gonePot1, { say: 0 }),
        pot2: potPose(WIDE.gonePot2, { say: 0 }),
        startTape: { ...WIDE.goneTape, t1: 0, t2: 0, other: 1, rows: 2, names: 2, heat: STRONG },
        lblPot1: { x: 16, y: 42.5 },
        lblPot2: { x: 46, y: 42.5 },
        ...startMarks(WIDE.pairSpace, false, WINGS_END, STRONG, [DOT_PAIR, DOT_PAIR], 0).pose,
      },
      cues: [runTo("tau", WINGS_END, WINGS_OVER), runTo("tau2", WINGS_END, WINGS_OVER), ...showTwo(WINGS_OVER, true)],
      narrow: {
        space: narrowSpace(NARROW.goneSpace),
        pot1: NARROW.gonePot1,
        pot2: NARROW.gonePot2,
        startTape: NARROW.goneTape,
        lblPot1: { x: 25, y: 70.5 },
        lblPot2: { x: 75, y: 70.5 },
        ...startMarks(NARROW.goneSpace, true, WINGS_END, STRONG, [DOT_PAIR, DOT_PAIR], 0).pose,
      },
    },
    {
      id: "price",
      pose: { scale: { ...WIDE.scale, sel: DIGITS_RANGE.min, first: DIGITS_RANGE.min, term: 0 } },
      acts: ["digits"],
      narrow: { scale: NARROW.scale },
    },
    {
      id: "meaning",
      pose: { scale: { ...WIDE.scale, sel: DIGITS_RANGE.max, first: DIGITS_RANGE.min, term: 1 } },
      narrow: { scale: NARROW.scale },
    },
    {
      id: "butterfly",
      pose: { paper: { ...WIDE.all, ...PAPER_DONE }, lblButterfly: { x: splitAt(WIDE.all)[0], y: BUTTERFLY_Y } },
      narrow: { paper: NARROW.all, lblButterfly: { x: splitAt(NARROW.all)[0], y: BUTTERFLY_Y_NARROW } },
    },
    {
      id: "calm",
      pose: {
        space: spacePose({ ...AT_END, older: OLDER, trail: 1, keep: TRAIL }, WIDE.calmSpace),
        pot1: potPose(WIDE.calmPot, { heat: MEDIUM, fire: FIRE[1], rise: 1 }),
        digits: { ...WIDE.calmDigits, t: 0, heat: STRONG },
        lost: { ...WIDE.calmLost, t: 0, heat: STRONG },
        lblMid: { x: WIDE.calmLost.x0, y: 2.5 },
        ...calmMarks(WIDE.calmSpace, false, HEAT_START),
      },
      acts: ["heat"],
      narrow: {
        space: narrowSpace(NARROW.calmSpace),
        pot1: potPose(NARROW.calmPot, { heat: MEDIUM, fire: FIRE[1], rise: 1 }),
        digits: NARROW.calmDigits,
        lost: NARROW.calmLost,
        lblMid: { x: NARROW.calmLost.x0, y: 4 },
        ...calmMarks(NARROW.calmSpace, true, HEAT_START),
      },
    },
    {
      id: "next",
      pose: {
        space: spacePose({ a1: DIM, a2: DIM, h1: HEAD_DIM, h2: HEAD_DIM, tau: WINGS_END, tau2: WINGS_END }, WIDE.nextSpace),
        lost: { ...WIDE.calmLost, t: 0, heat: STRONG },
        lblMid: { x: WIDE.calmLost.x0, y: 2.5 },
        ...startNames(WIDE.nextSpace, false, 19.5),
      },
      narrow: {
        space: narrowSpace(NARROW.nextSpace),
        lost: NARROW.calmLost,
        lblMid: { x: NARROW.calmLost.x0, y: 4 },
        ...startNames(NARROW.nextSpace, true, 27),
      },
    },
  ],
  acts: {
    run: { start: 0, pose: (v: number) => ({ space: { tau: v, tau2: v }, ...fadeMarks(v) }) },
    digits: { start: DIGITS_RANGE.max, pose: (n: number) => ({ scale: { sel: n } }) },
    heat: {
      start: HEAT_START,
      pose: (k: number) => ({ space: { heat: HEATS[Math.round(k)] }, ...heated(k), ...calmMarks(WIDE.calmSpace, false, k) }),
      narrow: (k: number) => calmMarks(NARROW.calmSpace, true, k),
    },
    heatLow: { start: 0, pose: heated },
    heatMid: { start: 1, pose: heated },
    heatHigh: { start: 2, pose: heated },
  },
  links: [
    { item: "pot1", prop: "turns", of: (read) => turning(read.value("pot1", "heat"), timeOf(read, "tau"), read.loop(ROLL_PERIOD), 0) },
    { item: "pot1", prop: "spin", of: (read) => spinning(read.value("pot1", "heat"), timeOf(read, "tau"), 0) },
    { item: "pot2", prop: "turns", of: (read) => turning(read.value("pot2", "heat"), timeOf(read, "tau2"), read.loop(ROLL_PERIOD), GAP) },
    { item: "pot2", prop: "spin", of: (read) => spinning(read.value("pot2", "heat"), timeOf(read, "tau2"), GAP) },
    { item: "gap", prop: "t", of: (read) => read.value("space", "tau") },
    { item: "digits", prop: "t", of: (read) => read.value("space", "tau") },
    { item: "digits", prop: "heat", of: (read) => read.value("space", "heat") },
    { item: "lost", prop: "t", of: (read) => read.value("space", "tau") },
    { item: "lost", prop: "heat", of: (read) => read.value("space", "heat") },
    { item: "startTape", prop: "t1", of: (read) => read.value("space", "tau") },
    { item: "startTape", prop: "t2", of: (read) => read.value("space", "tau2") },
    { item: "flipTape", prop: "t1", of: (read) => read.value("clock", "t") },
    { item: "flipTape", prop: "t2", of: (read) => read.value("clock", "t") },
    { item: "flipTape", prop: "heat", of: (read) => read.value("pot1", "heat") },
    { item: "steps", prop: "value", of: (read) => stepsMade(STRONG, read.value("space", "tau")) },
    { item: "turnsNo", prop: "value", of: (read) => rolledAt(read.value("space", "tau")) },
  ],
});
