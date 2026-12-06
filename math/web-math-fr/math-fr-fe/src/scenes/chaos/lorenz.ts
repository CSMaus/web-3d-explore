import { INK, MUTED, ONE, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { SCALE_FROM, SLOT_Y, TIME_SPAN, digitsItem, lostItem, rollItem, scaleTimeX, tapeItem } from "@/scenes/chaos/lorenzItems";
import { defineScene } from "@/scenes/stage/engine";
import { dotOf, labelOf, numberOf, segmentOf } from "@/scenes/stage/items";
import type { Cue, LayerItem } from "@/scenes/stage/types";
import { HEATS, MEDIUM, STRONG, forecastOf, heatNear, rollAt, spinAt, startDigits } from "@/systems/lorenzStory";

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

// where the parts of the picture stand: the space of states over the right, the names under it, the foot of the picture
const SPACE = { x0: 40, y0: 26, x1: 100, y1: 74 };
const NAME_Y = 23.4;
const STATE_X = 70;
const FIRST_X = 41;
const SECOND_X = 99;
const NAME_X = 2;
const AXIS_Y = SLOT_Y.mid;
const DIGIT_Y = SLOT_Y.low;
const TIME_Y = SLOT_Y.top;
const DOT_SIZE = 3;
const LINE_W = 2;

const SPACE_PROPS = ["x0", "y0", "x1", "y1", "tau", "tau2", "from", "a1", "a2", "h1", "h2", "heat", "gap"] as const;
type SpaceProp = (typeof SPACE_PROPS)[number];
const space: LayerItem<SpaceProp> = { kind: "layer", props: SPACE_PROPS };

const tenth = (v: number) => String(Number(v.toFixed(1)));
const whole = (v: number) => String(Math.round(v));
const plus = (v: number) => `+${tenth(v)}`;

const items = {
  space,
  roll: rollItem,
  digits: digitsItem,
  lost: lostItem,
  runTape: tapeItem,
  startTape: tapeItem,
  lblState: labelOf(() => MUTED, "center"),
  lblFirst: labelOf(() => ONE, "left"),
  lblSecond: labelOf(() => TWO, "right"),
  lblTop: labelOf(() => INK, "left"),
  lblMid: labelOf(() => INK, "left"),
  lblLow: labelOf(() => INK, "left"),
  pAxis: segmentOf(() => MUTED, 1),
  pm8: dotOf(() => ONE),
  pm9: dotOf(() => ONE),
  pm10: dotOf(() => ONE),
  pm11: dotOf(() => ONE),
  pn8: numberOf(() => INK, "center", whole),
  pn9: numberOf(() => INK, "center", whole),
  pn10: numberOf(() => INK, "center", whole),
  pn11: numberOf(() => INK, "center", whole),
  pt8: numberOf(() => INK, "center", tenth),
  ptSel: numberOf(() => INK, "center", tenth),
  gain: segmentOf(() => TWO, LINE_W),
  gainNo: numberOf(() => TWO, "center", plus),
};
type Is = typeof items;

const first = DIGITS_RANGE.min;
const scaleX = (digits: number) => scaleTimeX(forecastOf(digits));

/** the space of states: where it stands, how far each start has run, and how strongly each line and point is drawn */
const spacePose = (own: Partial<Record<SpaceProp, number>> = {}) => ({ ...SPACE, a1: 0, a2: 0, h1: 0, h2: 0, tau: 0, tau2: 0, from: 0, heat: STRONG, gap: 1, ...own });
const BOTH = { a1: 1, a2: 1, h1: 1, h2: 1 };
const AT_END = { ...BOTH, tau: WINGS_END, tau2: WINGS_END };
const stateName = { lblState: { x: STATE_X, y: NAME_Y, text: L("Point in x, y, z space") } };
const startNames = {
  lblFirst: { x: FIRST_X, y: NAME_Y, text: L("First start") },
  lblSecond: { x: SECOND_X, y: NAME_Y, text: L("Second start") },
};
/** the names at the top and the foot of the left side of the picture's foot */
const rowNames = (top: string, low: string) => ({
  lblTop: { x: NAME_X, y: SLOT_Y.top, text: top },
  lblLow: { x: NAME_X, y: SLOT_Y.low, text: low },
});
const lostRow = { lblMid: { x: NAME_X, y: SLOT_Y.mid, text: L("Digits left") } };

/** the part of the scale every step has: the line, the first mark, its digits and its time, and the names */
const scaleBase = {
  pAxis: { x0: scaleTimeX(SCALE_FROM), y0: AXIS_Y, x1: scaleTimeX(TIME_SPAN), y1: AXIS_Y },
  pm8: { x: scaleX(first), y: AXIS_Y, size: DOT_SIZE },
  pn8: { x: scaleX(first), y: DIGIT_Y, value: first },
  pt8: { x: scaleX(first), y: TIME_Y, value: forecastOf(first) },
  ...rowNames(L("Forecast time"), L("Digits measured")),
};

/** the scale for a number of digits measured: a mark for each digit up to it, its forecast time, and the time gained */
function scalePose(digits: number) {
  const mark = (n: number) => ({ x: scaleX(n), y: AXIS_Y, size: DOT_SIZE, alpha: digits >= n ? 1 : 0 });
  const count = (n: number) => ({ x: scaleX(n), y: DIGIT_Y, value: n, alpha: digits >= n ? 1 : 0 });
  const more = digits > first ? 1 : 0;
  return {
    pm9: mark(first + 1),
    pm10: mark(first + 2),
    pm11: mark(DIGITS_RANGE.max),
    pn9: count(first + 1),
    pn10: count(first + 2),
    pn11: count(DIGITS_RANGE.max),
    ptSel: { x: scaleX(digits), y: TIME_Y, value: forecastOf(digits), alpha: more },
    gain: { x0: scaleX(first), y0: AXIS_Y, x1: scaleX(digits), y1: AXIS_Y, alpha: more },
    gainNo: { x: (scaleX(first) + scaleX(digits)) / 2, y: TIME_Y, value: forecastOf(digits) - forecastOf(first), alpha: more },
  };
}

/** a start moves to a time of its path over a number of seconds, from the entry of the step */
const runTo = (prop: "tau" | "tau2", to: number, over: number): Cue<Is> => ({ at: 0, item: "space", prop, to, over });

export const scene = defineScene({
  items,
  steps: [
    {
      id: "model",
      pose: { space: spacePose({ a1: 1, h1: 1 }), roll: {}, ...stateName },
      cues: [runTo("tau", MODEL_END, MODEL_OVER)],
    },
    {
      id: "wings",
      pose: { space: spacePose({ a1: 1, h1: 1, tau: WINGS_END }), roll: {}, ...stateName },
      cues: [runTo("tau", WINGS_END, WINGS_OVER)],
    },
    {
      id: "question",
      pose: {
        space: spacePose({ a1: 1, h1: 1, tau: WINGS_END }),
        roll: {},
        runTape: { t1: 0, t2: 0, other: 0 },
        ...rowNames(L("First run"), L("Second run")),
      },
      cues: [
        runTo("tau", WINGS_END, WINGS_OVER),
        { at: BEGIN, item: "runTape", prop: "t1", to: TIME_SPAN, over: TAPE_OVER },
        { at: BEGIN + TAPE_OVER + TAPE_GAP, item: "runTape", prop: "t2", to: TIME_SPAN, over: TAPE_OVER },
      ],
    },
    {
      id: "twin",
      pose: { space: spacePose({ h1: 1, h2: 1 }), roll: {}, digits: {}, ...startNames },
      cues: [runTo("tau", 0, REWIND_OVER), runTo("tau2", 0, REWIND_OVER)],
    },
    {
      id: "digits",
      pose: { space: spacePose(BOTH), roll: {}, digits: {}, lost: {}, ...lostRow, ...startNames },
      acts: ["run"],
    },
    {
      id: "gone",
      pose: { space: spacePose(AT_END), roll: {}, startTape: { t1: 0, t2: 0, other: 1 }, ...rowNames(L("First start"), L("Second start")), ...startNames },
      cues: [runTo("tau", WINGS_END, WINGS_OVER), runTo("tau2", WINGS_END, WINGS_OVER)],
    },
    {
      id: "price",
      pose: { space: spacePose(AT_END), roll: {}, ...startNames, ...scaleBase, ...scalePose(first) },
      acts: ["digits"],
    },
    {
      id: "meaning",
      pose: { space: spacePose({ ...AT_END, a1: DIM, a2: DIM }), roll: {}, lblFirst: { x: FIRST_X, y: NAME_Y, text: L("Chaos") }, ...scaleBase, ...scalePose(DIGITS_RANGE.max) },
    },
    {
      id: "calm",
      pose: { space: spacePose(AT_END), roll: {}, digits: {}, lost: {}, ...lostRow, ...startNames },
      acts: ["heat"],
    },
    {
      id: "next",
      pose: {
        space: spacePose({ a1: DIM, a2: DIM, h1: HEAD_DIM, h2: HEAD_DIM, tau: WINGS_END, tau2: WINGS_END }),
        lost: {},
        ...lostRow,
        ...startNames,
      },
    },
  ],
  acts: {
    run: { start: RUN_SPAN, pose: (v: number) => ({ space: { tau: v, tau2: v } }) },
    digits: { start: DIGITS_RANGE.max, pose: (n: number) => scalePose(n) },
    heat: { start: HEAT_START, pose: (k: number) => ({ space: spacePose({ ...AT_END, heat: HEATS[Math.round(k)] }) }) },
  },
  links: [
    { item: "roll", prop: "angle", of: (read) => rollAt(heatNear(read.value("space", "heat")), read.value("space", "tau")) },
    { item: "roll", prop: "spin", of: (read) => spinAt(heatNear(read.value("space", "heat")), read.value("space", "tau")) },
    { item: "digits", prop: "t", of: (read) => read.value("space", "tau") },
    { item: "digits", prop: "heat", of: (read) => read.value("space", "heat") },
    { item: "lost", prop: "t", of: (read) => read.value("space", "tau") },
    { item: "lost", prop: "heat", of: (read) => read.value("space", "heat") },
    { item: "startTape", prop: "t1", of: (read) => read.value("space", "tau") },
    { item: "startTape", prop: "t2", of: (read) => read.value("space", "tau2") },
  ],
});
